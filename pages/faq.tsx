import { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { Reveal } from '../components/home/fx';
import { PageHero, Swipe, PageFinale, Arrow } from '../components/site/PageKit';

/* Answers describe what the product actually does. The previous list was
   consulting-template copy: programs for grades 5–8 that don't exist, a
   "Family Progress Hub" with messaging and quarterly reports, and policies
   (a satisfaction guarantee, scholarships) nobody had confirmed. Add a
   policy here only once it is real. */
const faqs = [
  {
    question: 'What is AdmitsOnly?',
    answer: 'A notebook for all four years of high school. Students keep their activities and grades, write essays with live feedback, study with friends in Study Pods, explore careers by major, build a college list on the College Map, and track every application and deadline, all in one place.',
  },
  {
    question: 'Is it free?',
    answer: 'Yes, the notebook is free to start, with no card needed. A few extras are paid, such as the full library of sample essays, and one-on-one consulting with a mentor is a separate paid service.',
  },
  {
    question: 'Which grades is it for?',
    answer: 'Grades 9 through 12. Ninth graders build good habits and log activities as they happen; seniors manage applications, essays and decisions. Parents and tutors can join to follow along.',
  },
  {
    question: 'How does the essay feedback work?',
    answer: 'Paste or write a draft and, once it passes about 40 words, you see the few changes most worth making (each with an example), words a busy reader might trip on, and how the draft reads overall. It is guidance, not a grade. When you are ready, you can send the draft to a tutor for a human review.',
  },
  {
    question: 'Who can see my essays and progress?',
    answer: 'Only you, unless you connect a parent or tutor. You share a connection code from Settings, and you can remove a connection at any time. Study Pod messages are visible to that pod\u2019s members.',
  },
  {
    question: 'How do parents and tutors connect to a student?',
    answer: 'The student shares their connection code from Settings. A parent or tutor creates their own account, enters the code, and can then follow the progress the student shares. Tutors can also invite a student from their roster by email.',
  },
  {
    question: 'Are the college deadlines official?',
    answer: 'They are the dates each school has typically used in recent years, so you can plan ahead. Schools change dates from year to year, so always confirm on the school\u2019s own admissions website before you submit.',
  },
  {
    question: 'How does one-on-one consulting work?',
    answer: 'It starts with a free strategy call to understand the student\u2019s goals. From there a mentor builds a plan across writing, SAT/ACT preparation, career guidance or college admissions, with regular check-ins. Ask on the call about format, schedule and pricing.',
  },
  {
    question: 'How do I delete my account or my data?',
    answer: 'Email info@admitsonly.com from the address on your account and we will delete your account and everything in it, or send you a copy first if you would like one.',
  },
];

function AccordionItem({ id, question, answer, isOpen, onToggle }: {
  id: string;
  question: string;
  answer: string;
  isOpen: boolean;
  onToggle: () => void;
}) {
  return (
    <div className={`rounded-[20px] border bg-card transition-colors duration-200 ${isOpen ? 'border-ink/[0.14] home-window' : 'border-ink/[0.08] hover:border-ink/[0.18]'}`}>
      <button
        id={`${id}-q`}
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-controls={`${id}-a`}
        className="w-full text-left px-5 sm:px-6 py-5 flex justify-between items-center gap-4"
      >
        <span className="text-[16.5px] font-semibold text-primary leading-snug">{question}</span>
        <span className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center transition-transform duration-200 motion-reduce:transition-none ${isOpen ? 'home-tile tone-butter rotate-45' : 'bg-ink/[0.05] text-slate-500'}`} aria-hidden>
          <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="7" y1="1" x2="7" y2="13" />
            <line x1="1" y1="7" x2="13" y2="7" />
          </svg>
        </span>
      </button>
      <div
        id={`${id}-a`}
        role="region"
        aria-labelledby={`${id}-q`}
        aria-hidden={!isOpen}
        className={`grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none ${isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
      >
        <div className="overflow-hidden">
          <p className="px-5 sm:px-6 pb-5 text-slate-600 leading-relaxed">{answer}</p>
        </div>
      </div>
    </div>
  );
}

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })),
  };

  return (
    <>
      <Head>
        <title>FAQ: The Notebook, Privacy and Consulting | AdmitsOnly</title>
        <meta name="description" content="Answers about AdmitsOnly: what is free, who can see a student's work, how parents and tutors connect, and how one-on-one college consulting works." />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </Head>

      <PageHero
        pill="Support"
        title={<>Frequently asked <Swipe>questions</Swipe></>}
        lead="Quick answers about the notebook, your privacy, and one-on-one consulting."
      />

      <section className="max-w-3xl mx-auto px-6 pb-12 sm:pb-16 lg:pb-20">
        <Reveal className="space-y-3">
          {faqs.map((faq, i) => (
            <AccordionItem
              key={faq.question}
              id={`faq-${i}`}
              question={faq.question}
              answer={faq.answer}
              isOpen={openIndex === i}
              onToggle={() => setOpenIndex(openIndex === i ? null : i)}
            />
          ))}
        </Reveal>
      </section>

      <PageFinale
        title={<>Still have <Swipe>questions</Swipe>?</>}
        text="We're happy to help. Schedule a free strategy call or send us a message and we'll get back to you within one business day."
      >
        <Link href="/contact" className="btn-primary text-base !px-6 !py-3 inline-flex items-center gap-2">Contact us <Arrow /></Link>
        <Link href="/essay-checker" className="btn-secondary text-base !px-6 !py-3">Try the essay checker</Link>
      </PageFinale>
    </>
  );
}
