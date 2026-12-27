import { useState } from 'react';
import ParentPage from '../../components/parent/ParentPage';
import EssayCheckout from '../../components/EssayCheckout';
import { Card, CardHead } from '../../components/parent/ui';
import { Swipe, TickList } from '../../components/site/PageKit';
import { firstNameOf, type FamilyStudent } from '../../lib/family';

function Library({ student }: { student: FamilyStudent }) {
  const [done, setDone] = useState('');
  const first = firstNameOf(student.name, 'Your student');
  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      {done ? (
        <p className="home-tint tone-mint rounded-[24px] p-6 text-[17px] font-semibold text-primary" role="status">
          Thank you. {done === 'all' ? 'Every essay' : 'Every University of California essay'} is now open on {first}’s account, under Essay Samples.
        </p>
      ) : (
        <EssayCheckout key={student.id} title={`Open the library for ${first}`} text="Pay once from your own account. Nothing is charged to your student, and there is no subscription."
          student={{ id: student.id, name: first }} onBought={setDone} />
      )}
      <Card aria-labelledby="about-library">
        <CardHead id="about-library" title="Before you buy" />
        <TickList className="mt-4" items={[
          `${first} can already read at least one essay for every college in the library, free.`,
          'The essays are examples to learn from, with names removed. Copying one would hurt an application.',
          'Ask first. Some students find examples helpful, and others would rather start from a blank page.',
        ]} />
      </Card>
    </div>
  );
}

export default function ParentLibrary() {
  return (
    <ParentPage title="Essay library" heading={() => <>The essay <Swipe>library</Swipe></>} lead={() => 'College essays that worked, by admitted students, for yours to read before writing their own.'}>
      {({ student }) => <Library student={student} />}
    </ParentPage>
  );
}
