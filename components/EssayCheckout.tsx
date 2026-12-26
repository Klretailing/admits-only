import { useEffect, useId, useRef, useState } from 'react';
import { Tick } from './site/PageKit';

/* Buying access to the essay library. Used by the reader, the library page
   and the parent page, so there is one checkout to keep right.
   The server sets every price and decides what a payment unlocks; this only
   shows the choices and hands PayPal's order number back. */

interface Tier { id: 'uc' | 'all'; name: string; scope: string; price: number; includes: string }
interface Config { configured: boolean; clientId: string | null; tiers?: Tier[]; owned?: { all: boolean; schools: string[] } }

let sdk: Promise<any> | null = null;
function loadPaypal(clientId: string): Promise<any> {
  if ((window as any).paypal) return Promise.resolve((window as any).paypal);
  sdk ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=USD&intent=capture`;
    s.async = true;
    s.onload = () => ((window as any).paypal ? resolve((window as any).paypal) : reject(new Error('paypal missing')));
    s.onerror = () => { sdk = null; reject(new Error('sdk load failed')); };
    document.body.appendChild(s);
  });
  return sdk;
}

export default function EssayCheckout({ title, text, essay, minor = false, student, onBought }: {
  title: string; text: string;
  /** The essay being read, so each choice can say whether it opens it. */
  essay?: { school: string; uc: boolean };
  minor?: boolean;
  /** Set when a parent is buying for their student. */
  student?: { id: string; name: string };
  onBought: (scope: string) => void;
}) {
  const uid = useId().replace(/[^a-z0-9]/gi, '');
  const [config, setConfig] = useState<Config | null>(null);
  const [adult, setAdult] = useState(false);
  const [error, setError] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const bought = useRef(onBought);
  bought.current = onBought;
  const studentId = student?.id;
  const blocked = minor && !adult;

  useEffect(() => {
    let on = true;
    setConfig(null);
    fetch(`/api/paypal/config${studentId ? `?studentId=${encodeURIComponent(studentId)}` : ''}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((c) => { if (on) setConfig(c); })
      .catch(() => { if (on) setConfig({ configured: false, clientId: null }); });
    return () => { on = false; };
  }, [studentId]);

  const owned = config?.owned;
  const tiers = (config?.tiers || []).filter((t) => !owned?.all && !owned?.schools.includes(t.scope));
  const showing = tiers.map((t) => t.id).join(',');

  useEffect(() => {
    if (!config?.configured || !config.clientId || !showing || blocked) return;
    let on = true;
    const mounted: any[] = [];
    setLoadFailed(false);
    loadPaypal(config.clientId).then((paypal) => {
      if (!on) return;
      for (const tier of showing.split(',')) {
        const box = document.getElementById(`pay-${uid}-${tier}`);
        if (!box) continue;
        box.innerHTML = '';
        const buttons = paypal.Buttons({
          style: { color: tier === 'all' ? 'gold' : 'white', shape: 'pill', label: 'pay', height: 44 },
          createOrder: async () => {
            setError('');
            const r = await fetch('/api/paypal/create-order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tier, studentId }) });
            const d = await r.json().catch(() => ({}));
            if (!d.id) { setError(r.status === 409 ? d.error : 'Checkout didn’t start. You haven’t been charged. Try again in a minute.'); throw new Error('no order'); }
            return d.id;
          },
          onApprove: async (data: any) => {
            const send = () => fetch('/api/paypal/capture-order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderID: data.orderID }) }).then((r) => r.json()).catch(() => ({}));
            // Asking twice is safe: PayPal and our database both treat an order as one payment.
            let d: any = await send();
            if (!d.ok) d = await send();
            if (d.ok) bought.current(d.scope || 'all');
            else setError('We couldn’t confirm the payment. Before trying again, write to info@admitsonly.com and we’ll sort it out.');
          },
          onError: () => setError((e) => e || 'Something went wrong with checkout. You can try again.'),
        });
        if (typeof buttons.isEligible === 'function' && !buttons.isEligible()) continue;
        mounted.push(buttons);
        buttons.render(`#${box.id}`)?.catch?.(() => {});
      }
    }).catch(() => { if (on) setLoadFailed(true); });
    return () => { on = false; mounted.forEach((b) => { try { b.close(); } catch { /* already gone */ } }); };
  }, [config?.configured, config?.clientId, showing, blocked, uid, studentId]);

  if (config && owned?.all) return (
    <p className="home-tint tone-mint rounded-[20px] px-5 py-4 text-[15.5px] text-primary">{student ? `${student.name} already has the full library.` : 'You already have the full library.'}</p>
  );

  return (
    <section className="rounded-[24px] border border-ink/[0.08] bg-paper p-5 sm:p-6">
      <h3 className="text-xl font-semibold">{title}</h3>
      <p className="mt-1.5 max-w-lg text-[15px] leading-relaxed text-slate-700">{text}</p>

      {!config ? <p className="mt-5 text-sm text-slate-600">Loading prices…</p> : (
        <>
          {minor && config.configured && (
            <div className="home-tint tone-butter mt-5 rounded-[20px] p-4">
              <p className="text-[15px] font-semibold text-primary">This part is for a parent or guardian</p>
              <p className="mt-1 text-[14.5px] leading-snug text-slate-700">Payments go through PayPal, which is for adults. They can pay here with you, or from their own free parent account.</p>
              <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-[14.5px] text-primary">
                <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} className="mt-0.5 h-4 w-4" />
                <span>I&apos;m a parent or guardian, or one is here buying this with me.</span>
              </label>
            </div>
          )}
          <div className={`mt-5 grid grid-cols-1 items-stretch gap-4 ${tiers.length > 1 ? 'sm:grid-cols-2' : 'max-w-md'}`}>
            {tiers.map((t) => {
              const opens = !essay || t.id === 'all' || essay.uc;
              return (
                <div key={t.id} className="flex flex-col rounded-[20px] border border-ink/[0.1] bg-card p-5">
                  <h4 className="text-[17px] font-semibold">{t.name}</h4>
                  <p className="mt-1 font-display text-3xl font-bold leading-none text-primary">${t.price.toFixed(2)} <span className="font-sans text-sm font-normal text-slate-600">once</span></p>
                  <ul className="mt-4 flex-1 space-y-2 text-[14.5px] leading-snug text-slate-700">
                    <li className="flex gap-2"><span className="mt-0.5"><Tick /></span>{t.includes}</li>
                    <li className="flex gap-2"><span className="mt-0.5"><Tick /></span>Read online or download</li>
                    {essay && !opens && <li className="font-medium text-amber-pencil">Doesn&apos;t include this {essay.school} essay</li>}
                  </ul>
                  {config.configured && !loadFailed && !blocked && <div className="mt-5"><div id={`pay-${uid}-${t.id}`} className="min-h-[44px]" /></div>}
                </div>
              );
            })}
          </div>
          {!config.configured && <p className="mt-4 text-[14.5px] text-slate-700">Checkout isn&apos;t open yet. The free essays are open to read now.</p>}
          {loadFailed && <p className="mt-4 text-[14.5px] text-red-pencil">PayPal didn&apos;t load. Refresh the page, or turn off your ad blocker for this site.</p>}
          {error && <p className="mt-4 text-[14.5px] font-medium text-red-pencil" role="alert">{error}</p>}
          {config.configured && <p className="mt-4 text-[13.5px] text-slate-600">One payment through PayPal, not a subscription. {student ? `It opens on ${student.name}’s account right away.` : 'It opens right away.'}</p>}
        </>
      )}
    </section>
  );
}
