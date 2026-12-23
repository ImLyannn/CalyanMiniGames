"""Collision tests: classic response modes, realistic regimes (impact angle, hit-and-run, airburst, tidal), explosion scaling.

Usage:  python tests/test_collisions.py [group ...] [--url URL] [--only target,target]   (--only filters the 'realistic' cases by target body)
Groups: modes realistic scale tidal    (default: all, about 4-5 minutes; run groups separately if your machine is slow)
Every collision is produced through the Impactor launcher (panel "Collisions") or the experiment presets.
"""
import sys
from common import *


def run_case(pg, target, radius_km, beta, speed, mode=None):
    """Launch an impactor at `target` and return the first collision-log record."""
    ev = pg.evaluate
    ev(f'{SIM}.resetSimulation()'); pg.wait_for_timeout(150)
    ev(f'{SIM}.collide.S.shake=false' + (f';{SIM}.collide.S.mode="{mode}"' if mode else ''))
    ev(f'{SIM}.selectBody("{target}")'); pg.wait_for_timeout(150)
    ev(f'(()=>{{const q=(i,v)=>{{const e=document.getElementById(i);e.value=v;e.dispatchEvent(new Event("input"))}};q("k-isize",{radius_km});document.getElementById("k-isize").value="{radius_km}";q("k-speed",{speed});q("k-beta",{beta});document.getElementById("k-launch").click()}})()')
    k = 0
    while ev(f'{SIM}.collisionLog.length') == 0 and k < 1500:
        ev(f'{SIM}.stepSimulation(5)'); k += 1
    return ev(f'{SIM}.collisionLog.at(-1)')


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    url = DEFAULT_URL
    if '--url' in sys.argv:
        url = sys.argv[sys.argv.index('--url') + 1]
        args = [a for a in args if a != url]
    only = None
    if '--only' in sys.argv:
        only = sys.argv[sys.argv.index('--only') + 1].split(',')
        args = [a for a in args if a != sys.argv[sys.argv.index('--only') + 1]]
    groups = args or ['modes', 'realistic', 'scale', 'tidal']
    R = Report()
    with sync_playwright() as p:
        br = launch(p)
        pg, errs = open_app(br, url)
        ev = pg.evaluate

        if 'modes' in groups:
            for mode, preset in (('impact', 'asteroid'), ('merge', 'asteroid'), ('bounce', 'belt2'), ('fragment', 'moonsize'), ('visual', 'asteroid')):
                ev(f'{SIM}.resetSimulation()'); pg.wait_for_timeout(150)
                ev(f'(()=>{{const e=document.getElementById("k-pre");e.value="{preset}";e.dispatchEvent(new Event("change"))}})()')
                ev(f'{SIM}.collide.S.mode="{mode}";{SIM}.collide.S.shake=false')
                k = 0
                while ev(f'{SIM}.collisionLog.length') == 0 and k < 900:
                    ev(f'{SIM}.stepSimulation(5)'); k += 1
                L = ev(f'{SIM}.collisionLog.at(-1)')
                for _ in range(8): ev(f'{SIM}.stepSimulation(20)')
                fin = ev(f'{SIM}.physics.activeBodies.every(b=>Number.isFinite(b.position.x+b.velocity.x))')
                uniq = ev(f'new Set({SIM}.physics.bodies.map(b=>b.id)).size=={SIM}.physics.bodies.length')
                n = ev(f'{SIM}.collisionLog.length')
                pairs = ev(f'{SIM}.collisionLog.map(x=>x.a+"|"+x.b)')
                me = L and L.get('momentumRelError')
                limit = 40 if mode == 'fragment' else 3   # fragments may legitimately re-accrete; every pair must still appear only once
                R.check(f'classic mode [{mode}]: detected, finite, unique ids, no repeated pair', bool(L) and fin and uniq and n <= limit and len(pairs) == len(set(pairs)) and not any('Sun' in x and 'Moon' in x for x in pairs), f'log={n}' + (f' momentum err {me:.1e}' if me is not None else ''))

        if 'realistic' in groups:
            expect = [  # target, radius km, impact parameter, speed km/s, expected regime
                ('earth', 5000, 0, 25, 'catastrophic disruption'), ('earth', 5000, 0.9, 25, 'hit-and-run'), ('earth', 5000, 0.9, 8, 'graze-and-merge'),
                ('earth', 1737, 0, 25, 'partial disruption'), ('earth', 5, 0, 25, 'cratering'), ('earth', 0.0005, 0, 25, 'airburst'),
                ('venus', 0.05, 0, 25, 'airburst'), ('mars', 0.0005, 0, 25, 'cratering'), ('jupiter', 5, 0, 25, 'absorbed in a gas giant')]
            for tg, rad, beta, v, regime in [c for c in expect if only is None or c[0] in only]:
                L = run_case(pg, tg, rad, beta, v, 'realistic')
                got = L and L['regime']
                me = L and L.get('momentumRelError')
                R.check(f'realistic: {tg} <- {rad} km impactor, beta {beta}, {v} km/s -> {regime}', got == regime, f'got {got}, angle {L and L["impactAngleDeg"]} deg' + (f', momentum err {me:.1e}' if me is not None else ''))

        if 'scale' in groups:
            last = -1
            for rad in (0.05, 5, 50, 1737, 5000):
                L = run_case(pg, 'earth', rad, 0, 25, 'impact')
                fx = ev(f'(()=>{{const e={SIM}.collide.FX.filter(x=>x.t<x.dur).sort((a,b)=>a.t-b.t)[0];return e&&{{flash:Math.round(e.maxFlash),ring:+e.ringR.toFixed(1),n:e.n}}}})()')
                R.check(f'explosion scale: {rad} km impactor ({L and L["severity"]}) is larger than the previous one', bool(fx) and fx['flash'] >= last, fx); last = fx['flash'] if fx else last

        if 'tidal' in groups:
            for label, r in (('inside the Roche limit (90,000 km)', 90000), ('outside it (150,000 km)', 150000)):
                ev(f'{SIM}.resetSimulation()'); ev(f'{SIM}.setParam("jupiter.enabled",true)'); pg.wait_for_timeout(200)
                ev(f'(()=>{{const I={SIM}.interact,J={SIM}.physics.getBody("jupiter"),G=6.6743e-20,r={r},v=Math.sqrt(G*J.mass/r);I.create({{name:"Rubble body",kind:"Asteroid",type:"planet",mass:5.2e17,radius:50,parentId:"jupiter",color:11579568,pos:[J.position.x+r,J.position.y,J.position.z],vel:[J.velocity.x,J.velocity.y,J.velocity.z-v],noHistory:true}})}})()')
                k = 0
                while not ev(f'{SIM}.collisionLog.some(x=>x.regime==="tidal disruption")') and k < 300:
                    ev(f'{SIM}.stepSimulation(5)'); k += 1
                broke = ev(f'{SIM}.collisionLog.some(x=>x.regime==="tidal disruption")')
                R.check(f'tidal disruption: rubble body {label}', broke == (r < 100000), f'broke={broke}')
            ev(f'{SIM}.resetSimulation()'); pg.wait_for_timeout(300)
            for _ in range(40): ev(f'{SIM}.stepSimulation(25)')
            R.check('no false tidal or collision events at start-up (all planets active)', ev(f'{SIM}.collisionLog.length') == 0)

        R.check('no JavaScript errors', not errs, errs[:3])
        br.close()
    R.finish()


if __name__ == '__main__':
    main()
