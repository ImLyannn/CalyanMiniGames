"""Shared helpers for the browser tests (Playwright + Chromium)."""
import os, sys
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
DEFAULT_URL = 'file://' + os.path.join(ROOT, 'index.html')
SIM = 'window.cosmic.simulation'
# Software WebGL so the tests also run on machines without a GPU.
CHROMIUM_ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']


class Report:
    """Collects PASS/FAIL lines and sets the process exit code."""
    def __init__(self):
        self.rows = []

    def check(self, name, ok, detail=''):
        self.rows.append((name, bool(ok), str(detail)))
        print(('PASS ' if ok else 'FAIL ') + name + (('  | ' + str(detail)[:160]) if detail else ''), flush=True)

    def finish(self):
        passed = sum(1 for _, ok, _ in self.rows if ok)
        print(f'{passed} / {len(self.rows)} passed')
        sys.exit(0 if passed == len(self.rows) else 1)


def open_app(browser, url=DEFAULT_URL, locale='en-US', wait=1800):
    """Open the app in a new page and return (page, js_errors)."""
    errors = []
    page = browser.new_page(viewport={'width': 1280, 'height': 800}, locale=locale)
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)[:160]))
    page.on('console', lambda m: errors.append(m.text[:160]) if m.type == 'error' else None)
    page.goto(url, timeout=90000)
    page.wait_for_timeout(wait)
    return page, errors


def launch(p):
    return p.chromium.launch(args=CHROMIUM_ARGS)
