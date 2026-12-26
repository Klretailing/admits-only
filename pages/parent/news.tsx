import ParentPage from '../../components/parent/ParentPage';
import NewsFeedPage from '../../components/news/NewsFeedPage';
import { Swipe } from '../../components/site/PageKit';

export default function ParentNews() {
  return (
    <ParentPage title="News" wide needsStudent={false} heading={<>This week in <Swipe>admissions</Swipe></>} lead="Admit rates, deadlines, aid and what changed at colleges. A new edition every Sunday, with a link to every source.">
      {() => <NewsFeedPage base="/parent/news" header={false} yours="your student’s list" />}
    </ParentPage>
  );
}
