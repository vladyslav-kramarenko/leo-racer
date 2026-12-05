type Turnstile = {
  render(container: string, options: { sitekey: string; action: string; callback: (token: string) => void; 'expired-callback': () => void; 'error-callback': () => void; theme: string; size: string }): string;
  reset(id: string): void;
};

const form = document.querySelector<HTMLFormElement>('#feedback-form')!;
const status = document.querySelector<HTMLElement>('#feedback-status')!;
const submit = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
const adult = form.elements.namedItem('adult') as HTMLInputElement;
let token = '';
let widgetId: string | undefined;
let api: Turnstile | undefined;
let loading = false;
let sending = false;
let sitekey = '';

function update(): void { submit.disabled = !adult.checked || !token || sending; }
function reset(): void { token = ''; if (widgetId !== undefined) api?.reset(widgetId); update(); }
function message(text: string): void { status.textContent = text; }
async function loadChallenge(): Promise<void> {
  if (api || loading || !adult.checked) return;
  loading = true;
  message('Loading spam protection…');
  try {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => { script.remove(); reject(new Error('Challenge unavailable')); };
      document.head.append(script);
    });
    api = (window as unknown as { turnstile: Turnstile }).turnstile;
    widgetId = api.render('#feedback-challenge', {
      sitekey, action: 'parent_feedback', theme: 'auto', size: 'flexible',
      callback: (value) => { token = value; message('Ready to send your feedback.'); update(); },
      'expired-callback': () => { token = ''; update(); message('Verification expired. Please verify again.'); },
      'error-callback': () => { token = ''; update(); message('Verification unavailable. Please reload the page and try again.'); },
    });
  } catch { api = undefined; message('Spam protection could not load. Please reload and try again.'); }
  finally { loading = false; }
}
adult.addEventListener('change', () => { update(); if (adult.checked) void loadChallenge(); else reset(); });
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!adult.checked || !token || sending || !form.reportValidity()) return;
  const fields = new FormData(form);
  sending = true; update(); message('Sending…');
  try {
    const response = await fetch('/api/v1/feedback', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adult: true, category: fields.get('category'), device: fields.get('device'), controls: fields.get('controls'), message: fields.get('message'), website: fields.get('website'), token }),
      cache: 'no-store', credentials: 'same-origin',
    });
    if (response.ok) { form.reset(); message('Thank you! Your feedback was accepted for delivery.'); }
    else if (response.status === 429) message('Too many attempts. Please try again later.');
    else message('Feedback was not sent. Please verify again and retry later.');
  } catch { message('Connection failed. Your feedback was not confirmed; please try again.'); }
  finally { sending = false; reset(); }
});
async function init(): Promise<void> {
  try {
    const response = await fetch('/api/v1/feedback/config', { cache: 'no-store' });
    if (!response.ok) return;
    const config = await response.json() as { sitekey?: string };
    if (!config.sitekey) return;
    sitekey = config.sitekey;
    form.hidden = false;
    message('Only adult parents and guardians should use this form.');
  } catch { /* Stay closed when configuration is unavailable. */ }
}
void init();
