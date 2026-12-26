import Head from 'next/head';
import Link from 'next/link';

/* Plain-language privacy notice. Written to match what the code does
   (see lib/email.ts, lib/ai.ts, lib/paypal.ts, pages/api/subscribe.ts, lib/analytics.ts).
   If a feature changes what is collected or who receives it, update this page. */

const UPDATED = 'December 26, 2026';

export default function Privacy() {
  return (
    <>
      <Head>
        <title>Privacy | AdmitsOnly</title>
        <meta name="description" content="What AdmitsOnly collects, why, who helps us run the service, and how to have your data deleted." />
      </Head>
      <article className="max-w-3xl mx-auto px-6 py-16 lg:py-20">
        <p className="note text-xl text-slate-600">the short version</p>
        <h1 className="mt-1 text-4xl font-bold text-primary">Privacy</h1>
        <p className="mt-2 text-sm text-slate-600">Last updated {UPDATED}</p>
        <p className="mt-6 text-lg text-slate-700 leading-relaxed">
          AdmitsOnly is a notebook for high school students, with a place for the parents and tutors they invite.
          We collect what the notebook needs to work, we never sell it, and you can ask us to delete it.
        </p>

        <div className="mt-10 space-y-8 text-slate-700 leading-relaxed">
          <section>
            <h2 className="text-2xl font-bold text-primary">What we collect</h2>
            <ul className="mt-3 list-disc pl-5 space-y-2">
              <li><strong>Your account:</strong> name, email address, the month and year you were born, a scrambled (hashed) copy of your password, and whether you are a student, parent or tutor. We ask for your full date of birth to check your age when you sign up, but keep only the month and year.</li>
              <li><strong>What you put in your notebook:</strong> grades and test scores, activities, essays and drafts, college lists, deadlines and notes, résumé details you choose to add (such as a phone number), Study Pod messages and files. Documents you import activities from are read on your device and not uploaded; only the activities you add are saved.</li>
              <li><strong>For parents:</strong> to-dos you add, and, if you use the Costs page, your college budget, savings, home state, scholarships and the prices or award-letter amounts you type in. Only you can see these. Your student and their tutor cannot.</li>
              <li><strong>For tutors:</strong> students on your roster, sessions, lesson notes, reviews and earnings you record.</li>
                <li><strong>Session rooms and lesson pages:</strong> video and audio in a session room go directly between the people in it and are never recorded or stored by us. If everyone in the session agrees to a lesson page, each person&apos;s browser turns their own speech into text using the browser&apos;s built-in speech service (Google&apos;s in Chrome, Apple&apos;s in Safari). We use that text to write the lesson page with Anthropic&apos;s AI, then delete it when the session ends; we keep only the finished page, which the tutor reviews before sharing it with the student. Anyone in the session can pause the lesson page, and each person can take back their agreement, at any time.</li>
              <li><strong>How the site is used:</strong> pages visited, buttons used and time spent, so we can tell what works. When you are signed in, this is linked to your account.</li>
              <li><strong>How you found us:</strong> when you make an account we save where you first came from, such as &ldquo;google&rdquo; or the name of a link we shared, so we know what is worth doing more of.</li>
              <li><strong>If you write to us or book a call:</strong> your name, email and message, plus anything optional you add: a phone number, who you are, the student&apos;s grade, the help you want and a good time to talk. We use it to answer you.</li>
              <li><strong>If you subscribe to the newsletter:</strong> name, email, grade and region. School district, main interest and a phone number only if you choose to give them.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-primary">Who can see your work</h2>
            <p className="mt-3">
              Only you, unless you connect a parent or tutor. You can remove a connection at any time in Settings. Study
              Pod messages are visible to the pod&apos;s members; community channels are visible to every student.
            </p>
            <ul className="mt-3 list-disc pl-5 space-y-2">
              <li><strong>A connected parent</strong> sees your college list, deadlines and checklists, where each application stands, and your essay titles with whether each is finished. They do not see what an essay says, its scores, tutor feedback, or your private notes about a school.</li>
              <li><strong>A connected tutor</strong> can also read your essays and their scores, and sees your GPA and test scores. They do not see your private notes about a school.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-primary">Services that help us run AdmitsOnly</h2>
            <ul className="mt-3 list-disc pl-5 space-y-2">
              <li><strong>Vercel</strong> hosts the website and its database.</li>
              <li><strong>Anthropic</strong> powers the AI features: Adam and the lesson pages in session rooms. When you use one, the text you send it (and the parts of your notebook it needs to answer) goes to Anthropic to produce a reply. Under its commercial terms, Anthropic does not use this data to train its models.</li>
              <li><strong>Resend</strong> sends our emails, such as a welcome note, deadline reminders and password resets.</li>
              <li><strong>Beehiiv</strong> runs the newsletter.</li>
              <li><strong>PayPal</strong> handles payments. We never see or store your card details.</li>
            </ul>
            <p className="mt-3">These services handle data only to provide their part of AdmitsOnly. We do not sell personal information, and we do not show ads.</p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-primary">Emails</h2>
            <p className="mt-3">
              We send a few useful emails, such as a reminder before a deadline, or a Sunday summary for connected parents. Every one has a link to change what you
              get, and you can turn them off in Settings. Account emails, like password resets, always send.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-primary">Students under 18</h2>
            <p className="mt-3">
              AdmitsOnly is made for high school students, so most of our students are teenagers. We take that seriously.
            </p>
            <ul className="mt-3 list-disc pl-5 space-y-2">
              <li><strong>13 and older only.</strong> Students must be at least 13. We ask for a date of birth at sign-up and don&apos;t create accounts for anyone younger, and we don&apos;t keep what they entered. If you believe a child under 13 has an account, email us and we will delete it.</li>
              <li><strong>Parents and tutors are adults.</strong> Parent and tutor accounts are for people 18 and older.</li>
              <li><strong>Extra protections for under-18s.</strong> In community channels that any student can read, students appear as first name and last initial only. Email addresses are never shown to other students. Purchases ask for a parent or guardian, since our payment provider is for adults.</li>
              <li><strong>An AI that knows its audience.</strong> Adam, our AI guide, tells you it is an AI, keeps conversations age-appropriate, won&apos;t write essays for you to submit as your own, and points you to a trusted adult and the 988 Suicide &amp; Crisis Lifeline if you mention you&apos;re struggling.</li>
              <li><strong>No ads, no selling data.</strong> We don&apos;t sell personal information or use it for advertising.</li>
            </ul>
            <p className="mt-3">
              <strong>Parents and guardians</strong> of a student under 18 can ask us to show them what we hold about their
              child, correct it, or delete the account. Email{' '}
              <a href="mailto:info@admitsonly.com" className="font-semibold underline underline-offset-4">info@admitsonly.com</a>{' '}
              and we will confirm the request with the account&apos;s email address first.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-primary">How we protect your information</h2>
            <ul className="mt-3 list-disc pl-5 space-y-2">
              <li><strong>Encrypted in transit.</strong> Every connection to AdmitsOnly uses HTTPS (TLS), and browsers are told to never connect without it.</li>
              <li><strong>Encrypted at rest.</strong> Your data is stored in a managed database whose provider encrypts stored data, and our connection to it is encrypted too.</li>
              <li><strong>Passwords are never stored.</strong> We keep only a one-way bcrypt hash, so not even we can read your password. Very common passwords are refused, and repeated failed sign-ins pause sign-in for that account.</li>
              <li><strong>Only the right people see your work.</strong> Every request checks that you are allowed to see or change what you asked for, and our tests check those rules before each release.</li>
              <li><strong>Payments stay with PayPal.</strong> Card and bank details are entered with PayPal and never reach our servers.</li>
              <li><strong>Less data, less risk.</strong> We collect only what the notebook needs, such as birth month and year rather than your full birthday.</li>
            </ul>
            <p className="mt-3">
              No system can promise perfect security. If we learn of a breach that affects your information, we will tell
              you promptly, as the law requires.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-primary">Your choices</h2>
            <p className="mt-3">
              You can update most of your information yourself in the app. To get a copy of your data or have your
              account and everything in it deleted, email{' '}
              <a href="mailto:info@admitsonly.com" className="font-semibold underline underline-offset-4">info@admitsonly.com</a>{' '}
              from the address on your account. California residents have additional rights under the CCPA, including
              the right to know, delete and correct, and we honor them for everyone.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-primary">Changes</h2>
            <p className="mt-3">
              If we change how we handle your information, we will update this page and the date above. For significant
              changes, we will tell signed-up users by email. See also our <Link href="/terms" className="font-semibold underline underline-offset-4">Terms</Link>.
            </p>
          </section>
        </div>
      </article>
    </>
  );
}
