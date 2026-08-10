import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icons.jsx';
import { Card, PageHeader, Badge, Avatar, EmptyState, LoadingBlock, Tabs } from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { useToast } from '../../lib/toast.jsx';
import { formatDate, relativeTime, titleCase } from '../../lib/format.js';

const STATUS = {
  pending: { label: 'Pending', tone: 'badge-warning' },
  accepted: { label: 'Accepted', tone: 'badge-success' },
  declined: { label: 'Declined', tone: 'badge-neutral' }
};

export default function RecruiterOffers() {
  const toast = useToast();
  const [offers, setOffers] = useState(null);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    api.get('/recruiter/offers').then(setOffers).catch((err) => toast.error(err.message));
  }, []);

  if (!offers) return <LoadingBlock label="Loading offers" />;

  const counts = {
    all: offers.length,
    pending: offers.filter((o) => o.status === 'pending').length,
    accepted: offers.filter((o) => o.status === 'accepted').length,
    declined: offers.filter((o) => o.status === 'declined').length
  };
  const visible = filter === 'all' ? offers : offers.filter((offer) => offer.status === filter);

  return (
    <>
      <PageHeader title="Offers" subtitle="Every offer you have sent through the platform." icon="briefcase" />

      {offers.length === 0 ? (
        <EmptyState
          icon="briefcase"
          title="No offers sent yet"
          body="Open a candidate profile and use Hire this candidate to send your first offer."
          action={<Link to="/recruiter/search" className="btn-primary">Find candidates</Link>}
        />
      ) : (
        <>
          <Tabs
            className="mb-5 w-fit"
            value={filter}
            onChange={setFilter}
            tabs={[
              { value: 'all', label: 'All', count: counts.all },
              { value: 'pending', label: 'Pending', count: counts.pending },
              { value: 'accepted', label: 'Accepted', count: counts.accepted },
              { value: 'declined', label: 'Declined', count: counts.declined }
            ]}
          />

          <div className="stagger space-y-3">
            {visible.map((offer) => {
              const status = STATUS[offer.status] || STATUS.pending;
              return (
                <Card key={offer._id} hover className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <Link to={`/recruiter/candidates/${offer.studentId}`} className="flex min-w-0 items-start gap-3">
                      <Avatar name={offer.studentName} size={44} />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{offer.studentName}</p>
                        <p className="mt-0.5 text-sm text-muted">{offer.role} · {offer.company}</p>
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-faint">
                          <span>{titleCase(offer.employmentType)}</span>
                          {offer.ctc && <span>{offer.ctc}</span>}
                          {offer.location && <span>{offer.location}</span>}
                          {offer.startDate && <span>Starts {formatDate(offer.startDate)}</span>}
                        </div>
                      </div>
                    </Link>

                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <Badge tone={status.tone}>{status.label}</Badge>
                      <span className="text-[11px] text-faint">Sent {relativeTime(offer.createdAt)}</span>
                      {offer.respondedAt && (
                        <span className="flex items-center gap-1 text-[11px] text-faint">
                          <Icon name="check" className="h-3 w-3" /> Responded {relativeTime(offer.respondedAt)}
                        </span>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
