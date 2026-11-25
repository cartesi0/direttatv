from contextlib import ExitStack, contextmanager
from shutil import rmtree
from tempfile import mkdtemp
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Event, Lock, Thread
from queue import Full, Queue
from urllib.parse import parse_qs, urlsplit
from time import monotonic
import argparse
import json
import socket
import ctypes
from ctypes import wintypes

HOST = '127.0.0.1'
PORT = 17866
BASE = f'http://{HOST}:{PORT}'
API = '/api/incontri'
SCORER_LOOKUP_SECONDS = 13.5
SCORER_API = '/api/marcatore'
PAGE = Path(__file__).with_name('index.html')
SOURCE = 'https://www.diretta.it/'
EXTRACTOR = Path(__file__).with_name('leggi-diretta.js')
SCORER_EXTRACTOR = Path(__file__).with_name('leggi-marcatore.js')
PROFILE = Path(__file__).with_name('.profilo-diretta')


def valid_rows(rows):
    if not isinstance(rows, list) or len(rows) > 4000:
        return False

    def strings(obj, keys):
        return isinstance(obj, dict) and all(
            isinstance(obj.get(key), str) and len(obj[key]) <= 2048 for key in keys
        )

    return all(
        strings(row, ('id', 'league', 'region', 'homeScore', 'awayScore', 'time', 'stage'))
        and isinstance(row.get('live'), bool)
        and all(strings(row.get(side), ('name', 'logo')) for side in ('home', 'away'))
        for row in rows
    )


def is_match_url(url):
    try:
        parts = urlsplit(url)
        return (
            parts.scheme == 'https' and parts.netloc in {'www.diretta.it', 'diretta.it'}
            and parts.path.startswith('/partita/calcio/') and len(url) <= 1024
        )
    except ValueError:
        return False


def read_scorer(page, url, scores, script, timeout):
    from playwright.sync_api import Error, TimeoutError

    deadline = monotonic() + timeout / 1000
    for attempt in range(2):
        remaining = int((deadline - monotonic()) * 1000)
        if remaining <= 0:
            break
        # Read the live detail first, then fetch a fresh page if the incident is late.
        attempt_deadline = min(deadline, monotonic() + 5.0) if attempt == 0 else deadline
        try:
            load_budget = max(1, int((attempt_deadline - monotonic()) * 1000))
            page.goto(url, wait_until='commit', timeout=load_budget)
            if not is_match_url(page.url):
                return None
            wait_budget = max(1, int((attempt_deadline - monotonic()) * 1000))
            result = page.wait_for_function(script, arg=scores, timeout=wait_budget).json_value()
            if is_match_url(page.url):
                return result
        except TimeoutError:
            continue
        except Error:
            return None
    return None


class ScorerLookup:
    def __init__(self):
        self.queue = Queue(maxsize=6)
        self.stop = Event()
        self.thread = Thread(target=self.run, daemon=True)
        self.thread.start()

    def find(self, url, home, away):
        finished = Event()
        result = []
        expires = monotonic() + SCORER_LOOKUP_SECONDS
        try:
            self.queue.put_nowait((url, {'home': home, 'away': away}, expires, finished, result))
        except Full:
            return None
        return result[0] if finished.wait(SCORER_LOOKUP_SECONDS) and result else None

    def close(self):
        self.stop.set()
        try:
            self.queue.put_nowait(None)
        except Full:
            pass
        self.thread.join(6)

    def run(self):
        from playwright.sync_api import Error, sync_playwright

        script = SCORER_EXTRACTOR.read_text(encoding='utf-8-sig')
        with sync_playwright() as driver:
            browser = None
            try:
                while not self.stop.is_set():
                    job = self.queue.get()
                    if job is None:
                        break
                    url, scores, expires, finished, result = job
                    try:
                        if monotonic() >= expires:
                            continue
                        if browser is None or not browser.is_connected():
                            for channel in ('msedge', 'chrome'):
                                try:
                                    browser = driver.chromium.launch(
                                        channel=channel, headless=True, chromium_sandbox=True, timeout=2500
                                    )
                                    break
                                except Error:
                                    continue
                        if browser is None or not browser.is_connected() or monotonic() >= expires:
                            continue
                        page = browser.new_page()
                        try:
                            remaining = max(1, int((expires - monotonic()) * 1000))
                            result.append(read_scorer(page, url, scores, script, remaining))
                        finally:
                            page.close()
                    except Error:
                        pass
                    finally:
                        finished.set()
            finally:
                if browser is not None and browser.is_connected():
                    browser.close()


class Server(ThreadingHTTPServer):
    scorer = None
    allow_reuse_address = False

    def server_bind(self):
        if hasattr(socket, 'SO_EXCLUSIVEADDRUSE'):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()

    snapshots = None
    received = 0.0
    lock = Lock()


class Handler(BaseHTTPRequestHandler):
    def setup(self):
        super().setup()
        self.connection.settimeout(8)

    def send_data(self, status, content=b'', mime='text/plain; charset=utf-8'):
        self.send_response(status)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(content)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.end_headers()
        if content:
            try:
                self.wfile.write(content)
            except ConnectionError:
                pass

    def do_GET(self):
        if self.headers.get('Host') != f'{HOST}:{PORT}':
            self.send_data(403)
        elif self.path == '/':
            self.send_data(200, PAGE.read_bytes(), 'text/html; charset=utf-8')
        elif self.path.partition('?')[0] == SCORER_API:
            self.send_scorer()
        elif self.path == API:
            with self.server.lock:
                snapshot = self.server.snapshots
                active = snapshot is not None and monotonic() - self.server.received < 35
            content = json.dumps({'active': active, 'rows': snapshot}, ensure_ascii=False).encode()
            self.send_data(200, content, 'application/json; charset=utf-8')
        else:
            self.send_data(404)

    def send_scorer(self):
        parts = self.path.partition('?')[2]
        try:
            query = parse_qs(parts, max_num_fields=3)
            match_id = query['id'][0]
            home = int(query['home'][0])
            away = int(query['away'][0])
        except (ValueError, KeyError, IndexError):
            self.send_data(400)
            return
        with self.server.lock:
            row = next((row for row in self.server.snapshots or [] if row['id'] == match_id), None)
        scorer = self.server.scorer
        match_url = row.get('matchUrl', '') if row else ''
        plausible_score = (
            row and row['homeScore'].isascii() and row['homeScore'].isdigit()
            and row['awayScore'].isascii() and row['awayScore'].isdigit()
            and 0 <= home <= int(row['homeScore']) and 0 <= away <= int(row['awayScore'])
        )
        result = scorer.find(match_url, home, away) if scorer and plausible_score and is_match_url(match_url) else None
        self.send_data(200, json.dumps(result, ensure_ascii=False).encode(), 'application/json; charset=utf-8')

    def log_message(self, format, *args):
        pass


def display_bounds():
    class MonitorInfo(ctypes.Structure):
        _fields_ = [
            ('size', wintypes.DWORD), ('monitor', wintypes.RECT),
            ('work', wintypes.RECT), ('flags', wintypes.DWORD)
        ]

    user32 = ctypes.windll.user32
    callback_type = ctypes.WINFUNCTYPE(
        wintypes.BOOL, wintypes.HMONITOR, wintypes.HDC,
        ctypes.POINTER(wintypes.RECT), wintypes.LPARAM
    )
    get_info = user32.GetMonitorInfoW
    get_info.argtypes = [wintypes.HMONITOR, ctypes.POINTER(MonitorInfo)]
    get_info.restype = wintypes.BOOL
    monitors = []

    @callback_type
    def add_monitor(handle, _dc, _rect, _data):
        info = MonitorInfo(size=ctypes.sizeof(MonitorInfo))
        if get_info(handle, ctypes.byref(info)):
            area = info.work
            monitors.append((bool(info.flags & 1), area.left, area.top, area.right, area.bottom))
        return True

    enumerate_monitors = user32.EnumDisplayMonitors
    enumerate_monitors.argtypes = [wintypes.HDC, ctypes.POINTER(wintypes.RECT), callback_type, wintypes.LPARAM]
    enumerate_monitors.restype = wintypes.BOOL
    enumerate_monitors(None, None, add_monitor, 0)
    if not monitors:
        raise RuntimeError('Windows non ha indicato alcun monitor disponibile.')
    return min(monitors)


@contextmanager
def open_display(driver):
    profile = mkdtemp(prefix='tabellone-chrome-')
    try:
        context, page = start_display(driver, profile)
        try:
            yield page
        finally:
            context.close()
    finally:
        rmtree(profile, ignore_errors=True)


def start_display(driver, profile):
    primary, left, top, right, bottom = display_bounds()
    context = driver.chromium.launch_persistent_context(
        str(profile), channel='chrome', headless=False, no_viewport=True, chromium_sandbox=True, timeout=15000
    )
    try:
        page = context.pages[0] if context.pages else context.new_page()
        page.goto(BASE, wait_until='domcontentloaded', timeout=10000)
        session = context.new_cdp_session(page)
        window = session.send('Browser.getWindowForTarget')['windowId']
        session.send('Browser.setWindowBounds', {'windowId': window, 'bounds': {'windowState': 'normal'}})
        session.send('Browser.setWindowBounds', {
            'windowId': window,
            'bounds': {
                'left': left + 12, 'top': top + 12,
                'width': min(right - left - 24, 1050), 'height': min(bottom - top - 24, 700)
            }
        })
        session.send('Browser.setWindowBounds', {'windowId': window, 'bounds': {'windowState': 'fullscreen'}})
        session.detach()
        print('Tabellone in Chrome sul monitor ' + ('principale (unico disponibile).' if primary else 'secondario.'), flush=True)
        return context, page
    except Exception:
        context.close()
        raise


def collect(server):
    from playwright.sync_api import Error, sync_playwright

    script = EXTRACTOR.read_text(encoding='utf-8-sig')
    with sync_playwright() as driver, ExitStack() as displays:
        for channel in ('msedge', 'chrome'):
            try:
                context = driver.chromium.launch_persistent_context(
                    str(PROFILE), channel=channel, headless=False, chromium_sandbox=True, timeout=15000
                )
                break
            except Error:
                continue
        else:
            raise RuntimeError('Impossibile aprire Edge o Chrome. Verifica che uno dei due browser sia installato.')

        display_page = None
        try:
            page = context.pages[0] if context.pages else context.new_page()
            try:
                page.goto(SOURCE, wait_until='domcontentloaded', timeout=20000)
            except Error:
                print('Diretta.it non ha completato il caricamento. Controlla la finestra sorgente.', flush=True)

            try:
                display_page = displays.enter_context(open_display(driver))
            except (Error, RuntimeError) as error:
                print(f'Avvio automatico di Chrome non riuscito: {error}. Apri {BASE} in Chrome.', flush=True)

            previous_available = None
            while not page.is_closed():
                try:
                    page.evaluate(script, True)
                    rows = page.evaluate(script)
                    available = valid_rows(rows)
                except Error:
                    available = False
                if available:
                    with server.lock:
                        server.snapshots = rows
                        server.received = monotonic()
                if available != previous_available:
                    print('Dati Diretta.it ricevuti.' if available else 'In attesa della lista incontri su Diretta.it.', flush=True)
                    previous_available = available
                try:
                    page.wait_for_timeout(10000)
                except Error:
                    break
            print('Finestra Diretta.it chiusa. Riavvia il programma per riprendere gli aggiornamenti.', flush=True)
            while display_page is not None and not display_page.is_closed():
                try:
                    display_page.wait_for_timeout(1000)
                except Error:
                    break
        finally:
            context.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--no-browser', action='store_true', help='Avvia il solo server per la verifica locale.')
    args = parser.parse_args()
    with Server((HOST, PORT), Handler) as server:
        print(f'Tabellone attivo su {BASE}  |  Ctrl+C per chiudere', flush=True)
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            if not args.no_browser:
                try:
                    server.scorer = ScorerLookup()
                    collect(server)
                except (ImportError, RuntimeError) as error:
                    print(f'Sorgente non avviata: {error}', flush=True)
            while worker.is_alive():
                worker.join(.5)
        except KeyboardInterrupt:
            pass
        finally:
            server.shutdown()
            if server.scorer is not None:
                server.scorer.close()


if __name__ == '__main__':
    main()





