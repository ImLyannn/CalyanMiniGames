# User guide

Open the sidebar with the menu button (top left). Sections, from the top:

* **Alerts**: active physics warnings and the log of recent events (collisions, launched impactors, presets, input errors). There are no pop-ups; the number next to the title is the count.
* **Simulation**: play/pause, step, reset, time scale, gravity strength.
* **Mode**: Educational (coarser step, exaggerated Moon orbit) or Physics (finer step, true spin).
* **Visualization**: orbits, labels, grid, trails, stars, atmosphere.
* **Objects**, one section per body: all planets and dwarf planets are active when the app opens; moons are switched on one by one (their parent is switched on with them) or with the preset "Planets and Moons".
* **Small bodies**: asteroid belt (count, point size) and comets.
* **Grid & measure**: distance rings (unit: AU, million km, billion km, km), ruler between two objects, Sun distance of the selected object (now and mean).
* **Body sizes**: drawn sizes are proportional to the real radii (the Sun is about 109 times Earth, Jupiter about 11 times); one exaggeration factor applies to every body, with a minimum on-screen radius so tiny bodies stay visible. Choose "Enlarged (previous look)" to go back to the old sizes.
* **Interact & create**: interaction mode, drag plane, undo/reset/duplicate/delete, create objects, edit mass and radius, save and load an experiment (JSON).
* **Collisions**: contact size, collision response, explosion options, experiment presets, impactor launcher, events list.

## Interaction modes
* *Camera only*: drags move the camera.
* *Drag Position*: hold a body and drag; it keeps its velocity when released.
* *Drag and Throw*: release while moving to throw; the arrow shows direction and speed (capped at 200 km/s).
* *Set Velocity*: drag an arrow out of a body; an arrow length of 25 % of its distance to its parent equals circular speed.
* *Place Object*: click empty space to place the object configured under "Create object".
Dropping a held body close to another body on screen makes it snap onto it so it collides. `Esc` cancels a drag.

## Collisions
* **Contact size**: "Match the drawing" (bodies collide when their enlarged drawings touch; sandbox, not accurate) or "Physical radius".
* **Collision response**: Realistic (default; uses impact angle and speed), Visual only, Merge, Bounce, Impact, Fragmentation.
* The **Impactor launcher** sends an impactor (meteoroid to planet-sized) at the selected object with a chosen speed and impact parameter (0 = head-on, 1 = grazing).
* Explosion size follows the effective collision energy (minor to catastrophic, with the energy in megatons of TNT).
* Changing an initial-condition slider or pressing Reset removes the objects you created; save the experiment first if you want to keep it.

## Language and accessibility
Choose Bahasa Indonesia or English at the top; the choice is remembered and the simulation keeps running. Controls have text labels, status areas are announced by screen readers, and particles and camera shake start disabled when the browser asks for reduced motion.

## Keyboard
`Space` play/pause, `G` graphs, `D` performance panel, `H` help, `Esc` stop following / close panels.
