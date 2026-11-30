// Under a lesson: questions learners asked, answered by Pirento AI from the lesson's own words or by our team.
import {useState} from 'react';
import {Button} from '../../components/ui/Button';
import {TextArea} from '../../components/ui/TextArea';
import {internGrowth} from '../../data/site';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';

const copy = internGrowth.questions;

export function LessonQuestions({lessonId}) {
  const list = useApi(`/learning/lesson-questions/${lessonId}`);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const ask = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api(`/learning/lesson-questions/${lessonId}`, {method: 'POST', body: {text}});
      setText('');
      list.reload();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <section className="mt-12 max-w-3xl">
      <h2 className="text-2xl">{copy.title}</h2>
      <ul className="mt-4 space-y-4">
        {list.data?.map((q) => (
          <li key={q._id} className="rounded-[18px] border border-rule p-5 text-sm">
            <p className="font-medium">
              {q.text} <span className="font-normal text-muted">· {q.name}</span>
            </p>
            {q.answer ? (
              <>
                <p className="mt-3 whitespace-pre-wrap">{q.answer}</p>
                <p className="mt-2 text-xs text-muted">{q.answeredBy === 'ai' ? copy.byAi : copy.byTeam}</p>
              </>
            ) : (
              <p className="mt-2 text-muted">{copy.waiting}</p>
            )}
          </li>
        ))}
      </ul>
      <form onSubmit={ask} className="mt-6 space-y-3">
        <TextArea label={copy.ask} rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
        <Button type="submit" icon={null} disabled={text.trim().length < 5}>
          {copy.send}
        </Button>
        {error && (
          <p role="alert" className="text-sm">
            ⚠ {error}
          </p>
        )}
      </form>
    </section>
  );
}
