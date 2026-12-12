// The strip a staffer sees while viewing a customer's account: whose it is, that nothing can be changed, and the
// way back to that person's page in the admin.
import {useNavigate} from 'react-router-dom';
import {viewAs as copy} from '../../data/site';
import {useSession} from '../../lib/api/session';

export function ViewBar() {
  const {user, viewing, endView} = useSession();
  const navigate = useNavigate();
  if (!viewing) return null;
  const back = () => {
    const id = user._id;
    endView();
    navigate(`/admin/users/${id}`);
  };
  return (
    <div role="status" className="inverse fixed inset-x-0 bottom-0 z-50 border-t border-rule px-4 py-3 text-sm">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
        <span>
          {copy.viewing} <strong>{user?.name || user?.email}</strong>. {copy.readOnly}
        </span>
        <button type="button" onClick={back} className="rounded-full bg-accent px-4 py-2 font-medium text-on-accent">
          {copy.back}
        </button>
      </div>
    </div>
  );
}
