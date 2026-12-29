"""Smoke-test the checked-in offline sample in Chromium. No external packages."""
import html
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

APP = 'BufferDays'
CASE = """set('delay','3'); check(get('lag').innerText==='3 days');"""
browser = os.environ.get('CHROME') or shutil.which('google-chrome') or shutil.which('chromium')
if not browser:
    raise SystemExit('Set CHROME to a Chrome or Chromium executable.')
source = Path(APP+'.html').read_text(encoding='utf-8')
probe = """
<script>
window.addEventListener('load', () => {
  const get = id => document.getElementById(id);
  const set = (id,value,event='input') => {
    get(id).value = value;
    get(id).dispatchEvent(new Event(event,{bubbles:true}));
  };
  function check(ok) { if (!ok) throw Error('Unexpected sample state'); }
  try {
    check(document.querySelector('h1').innerText.trim().length > 0);
    check(document.documentElement.scrollWidth <= innerWidth + 1);
    __PROBE__
    check(document.documentElement.scrollWidth <= innerWidth + 1);
    parent.document.body.dataset.smoke = 'passed-' + innerWidth;
  } catch(e) { parent.document.body.dataset.failure = e.message; }
});
</script>""".replace('__PROBE__', CASE)
for width in (360, 768, 1366):
    with tempfile.TemporaryDirectory() as tmp:
        file = Path(tmp)/'example.html'
        frame = html.escape(source + probe, quote=True)
        file.write_text(f'<body><iframe style="border:0;width:{width}px;height:800px" srcdoc="{frame}"></iframe>', encoding='utf-8')
        args = [browser,'--headless','--disable-gpu','--no-first-run','--disable-background-networking',
                '--user-data-dir='+tmp+'/profile','--window-size=1500,900',
                '--virtual-time-budget=1200','--dump-dom',file.as_uri()]
        result = subprocess.run(args, capture_output=True, text=True, timeout=40)
        if result.returncode or f'data-smoke="passed-{width}"' not in result.stdout:
            detail = result.stdout.partition('data-failure="')[2].split('"')[0]
            raise SystemExit(f'{APP} {width}px failed. {detail} {result.stderr[-300:]}')
        print(APP,width,'OK')

# Exercise a real file fragment. A srcdoc iframe has its own about:srcdoc URL.
with tempfile.TemporaryDirectory() as tmp:
    file = Path(tmp)/'payroll.html'
    file.write_text(source + """
<script>
window.addEventListener('load', () => {
  const get = id => document.getElementById(id);
  if (get('mode').textContent !== 'Payroll example' || get('delay').value !== '2' ||
      !get('message').textContent.includes('First below reserve on 5 Jul') ||
      !get('stats').textContent.includes('10,000.00')) return;
  get('delay').value = '1';
  get('delay').dispatchEvent(new Event('input',{bubbles:true}));
  if (get('message').textContent.includes('reserve holds') &&
      document.documentElement.scrollWidth <= innerWidth + 1)
    document.body.dataset.payroll = 'passed';
});
</script>""", encoding='utf-8')
    result = subprocess.run([browser, '--headless', '--disable-gpu', '--no-first-run',
        '--disable-background-networking', '--user-data-dir='+tmp+'/profile',
        '--window-size=900,900', '--virtual-time-budget=1200', '--dump-dom',
        file.as_uri()+'#payroll-2'], capture_output=True, text=True, timeout=40)
    if result.returncode or 'data-payroll="passed"' not in result.stdout:
        raise SystemExit('Expected a 5 July reserve gap at two days and none at one day.')
    print(APP, 'payroll link and delay comparison OK')
