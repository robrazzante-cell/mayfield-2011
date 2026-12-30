// Email health check. Redwood's planning platform calls this daily and warns Rob if `ok` is not true.
// With ?test=1 it also emails Rob a short test, which keeps the Brevo key in use
// (Brevo turns off keys that go 90 days without use).
//
// Safe to be public: it reveals only yes/no, and can email only Rob. Brevo's own
// sending history is checked first, so repeat calls don't send more tests that month.
const SITE = 'Mayfield Class of 2011';
const SENDER = process.env.SENDER_EMAIL;
const ROB = 'rob@redwoodcommunication.com';
const SUBJECT = `Monthly check: ${SITE} email is working`;
const BREVO = 'https://api.brevo.com/v3/smtp';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  res.setHeader('Cache-Control', 'no-store');
  const headers = { 'api-key': process.env.BREVO_API_KEY || '', 'Content-Type': 'application/json' };

  try {
    const history = await fetch(`${BREVO}/statistics/events?days=28&event=requests&limit=1000&email=${encodeURIComponent(ROB)}`, { headers });
    if (!history.ok) {
      console.error('Email check: Brevo answered', history.status);
      return res.status(200).json({ ok: false });
    }
    const tested = ((await history.json()).events || []).some((e) => e.subject === SUBJECT);
    if (tested || !req.query || req.query.test !== '1') return res.status(200).json({ ok: true, tested });

    const sent = await fetch(`${BREVO}/email`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        sender: { name: SITE, email: SENDER },
        to: [{ email: ROB, name: 'Rob Razzante' }],
        subject: SUBJECT,
        textContent: `This automatic message confirms that the ${SITE} website can send email.\n\nIt goes out about once a month, which also keeps the email key from being turned off for lack of use. You do not need to do anything.`,
      }),
    });
    if (!sent.ok) console.error('Email check: test refused', sent.status);
    return res.status(200).json({ ok: sent.ok, tested: sent.ok });
  } catch (err) {
    console.error('Email check failed:', err.message);
    return res.status(200).json({ ok: false });
  }
}
