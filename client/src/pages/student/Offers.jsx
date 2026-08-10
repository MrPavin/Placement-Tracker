import { useEffect, useState } from 'react';
import { Icon } from '../../components/Icons.jsx';
import { Card, PageHeader, Badge, EmptyState, LoadingBlock, ConfirmDialog } from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { useToast } from '../../lib/toast.jsx';
import { formatDate, relativeTime, titleCase } from '../../lib/format.js';

const STATUS = {
  pending: { label: 'Awaiting your response', tone: 'badge-warning' },
  accepted: { label: 'Accepted', tone: 'badge-success' },
  declined: { label: 'Declined', tone: 'badge-neutral' }
};

export default function StudentOffers() {
  const toast = useToast();
  const [offers, setOffers] = useState(null);
  const [pending, setPending] = useState(null);

  const load = () => api.get('/student/offers').then(setOffers).catch((err) => toast.error(err.message));
  useEffect(() => { load(); }, []);

  const respond = async () => {
    await api.put(`/student/offers/${pending.offer._id}`, { response: pending.response });
    toast.success(pending.response === 'accepted' ? 'Offer accepted — congratulations!' : 'Offer declined');
    load();
  };

  if (!offers) return <LoadingBlock label="Loading offers" />;

  const open = offers.filter((offer) => offer.status === 'pending');

  return (
    <>
      <PageHeader
        title="Offers"
        subtitle="Offers recruiters have sent you through the platform."
        icon="briefcase"
      >
        {open.length > 0 && (
          <Badge tone="badge-warning">
            <Icon name="bell" className="h-3 w-3" /> {open.length} awaiting response
          </Badge>
        )}
      </PageHeader>

      {offers.length === 0 ? (
        <EmptyState
          icon="briefcase"
          title="No offers yet"
          body="Recruiters find candidates by searching a skill and sorting by score. Strengthening your evidence is what moves you up those lists."
        />
      ) : (
        <div className="stagger space-y-4">
          {offers.map((offer) => {
            const status = STATUS[offer.status] || STATUS.pending;
            return (
              <Card key={offer._id} className={`p-6 ${offer.status === 'pending' ? 'gradient-border' : ''}`}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand/12 text-brand ring-1 ring-brand/25">
                        <Icon name="building" className="h-5 w-5" />
                      </span>
                      <div>
                        <h3 className="font-semibold leading-tight">{offer.role}</h3>
                        <p className="text-sm text-muted">{offer.company}</p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted">
                      <Detail icon="briefcase" value={titleCase(offer.employmentType)} />
                      {offer.ctc && <Detail icon="star" value={offer.ctc} />}
                      {offer.location && <Detail icon="location" value={offer.location} />}
                      {offer.startDate && <Detail icon="calendar" value={`Starts ${formatDate(offer.startDate)}`} />}
                      <Detail icon="user" value={`From ${offer.recruiterName}`} />
                    </div>

                    {offer.message && (
                      <p className="mt-4 max-w-2xl rounded-xl border border-[rgb(var(--line)/0.1)] bg-[rgb(var(--line)/0.04)] px-4 py-3 text-sm italic leading-relaxed text-muted">
                        "{offer.message}"
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-3">
                    <Badge tone={status.tone}>{status.label}</Badge>
                    <span className="text-[11px] text-faint">{relativeTime(offer.createdAt)}</span>
                    {offer.status === 'pending' && (
                      <div className="flex gap-2">
                        <button className="btn-ghost btn-sm" onClick={() => setPending({ offer, response: 'declined' })}>
                          Decline
                        </button>
                        <button className="btn-primary btn-sm" onClick={() => setPending({ offer, response: 'accepted' })}>
                          <Icon name="check" className="h-3.5 w-3.5" /> Accept
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pending)}
        onClose={() => setPending(null)}
        onConfirm={respond}
        danger={pending?.response === 'declined'}
        confirmLabel={pending?.response === 'accepted' ? 'Accept offer' : 'Decline offer'}
        title={pending?.response === 'accepted' ? 'Accept this offer?' : 'Decline this offer?'}
        body={
          pending
            ? `${pending.offer.role} at ${pending.offer.company}. ${pending.offer.recruiterName} will be notified straight away, and this cannot be undone.`
            : ''
        }
      />
    </>
  );
}

function Detail({ icon, value }) {
  return (
    <span className="flex items-center gap-1.5">
      <Icon name={icon} className="h-3.5 w-3.5 text-faint" />
      {value}
    </span>
  );
}
