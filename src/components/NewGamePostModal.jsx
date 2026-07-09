import { useState } from 'react'
import Modal from './Modal'
import { Label, TextInput, Select } from './FormField'
import { AGE_GROUPS, DIVISIONS, REGIONS } from '../data/mockData'

const empty = {
  postType: 'looking',
  ageGroup: '',
  division: '',
  region: '',
  city: '',
  complexName: '',
  fieldLabel: '',
  fieldAddress: '',
  eventDate: '',
  expirationDate: '',
  notes: '',
}

export default function NewGamePostModal({ onClose, onSubmit }) {
  const [draft, setDraft] = useState(empty)
  const set = (field, value) => setDraft((d) => ({ ...d, [field]: value }))

  function handleSubmit(e) {
    e.preventDefault()
    onSubmit({ ...draft, type: 'game', expirationDate: draft.expirationDate || draft.eventDate.slice(0, 10) })
  }

  return (
    <Modal title="Post a game or scrimmage" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label required>Post type</Label>
          <div className="flex gap-2">
            {[
              { key: 'looking', label: 'Need opponent' },
              { key: 'have-info', label: 'Have a game, need info' },
            ].map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => set('postType', opt.key)}
                className={`flex-1 cursor-pointer rounded-lg border px-3 py-2.5 text-sm font-bold transition-colors duration-200 ${
                  draft.postType === opt.key
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white'
                    : 'border-[var(--color-border)] text-gray-500 hover:bg-[var(--color-muted)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div>
            <Label htmlFor="ageGroup" required>Age group</Label>
            <Select id="ageGroup" required value={draft.ageGroup} onChange={(e) => set('ageGroup', e.target.value)}>
              <option value="" disabled>Select...</option>
              {AGE_GROUPS.map((a) => <option key={a} value={a}>{a}</option>)}
            </Select>
          </div>
          <div>
            <Label htmlFor="division" required>Division</Label>
            <Select id="division" required value={draft.division} onChange={(e) => set('division', e.target.value)}>
              <option value="" disabled>Select...</option>
              {DIVISIONS.map((d) => <option key={d} value={d}>{d}</option>)}
            </Select>
          </div>
          <div>
            <Label htmlFor="region" required>Region</Label>
            <Select id="region" required value={draft.region} onChange={(e) => set('region', e.target.value)}>
              <option value="" disabled>Select...</option>
              {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </Select>
          </div>
        </div>

        <div>
          <Label htmlFor="city" required>City</Label>
          <TextInput id="city" required value={draft.city} onChange={(e) => set('city', e.target.value)} placeholder="Lincoln" />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="complexName" required>Complex / park name</Label>
            <TextInput id="complexName" required value={draft.complexName} onChange={(e) => set('complexName', e.target.value)} placeholder="Densmore Park" />
          </div>
          <div>
            <Label htmlFor="fieldLabel">Field / diamond #</Label>
            <TextInput id="fieldLabel" value={draft.fieldLabel} onChange={(e) => set('fieldLabel', e.target.value)} placeholder="Field 3" />
            <p className="mt-1.5 text-sm text-gray-500">Optional — only if the complex has more than one field.</p>
          </div>
        </div>

        <div>
          <Label htmlFor="fieldAddress" required>Address</Label>
          <TextInput id="fieldAddress" required value={draft.fieldAddress} onChange={(e) => set('fieldAddress', e.target.value)} placeholder="Start typing an address..." />
          <p className="mt-1.5 text-sm text-gray-500">In the live app, Google Maps will autopopulate this from what you type.</p>
        </div>

        <div>
          <Label htmlFor="eventDate" required>Date &amp; time</Label>
          <TextInput id="eventDate" type="datetime-local" required value={draft.eventDate} onChange={(e) => set('eventDate', e.target.value)} />
          <p className="mt-1.5 text-sm text-gray-500">This post auto-expires on the event date.</p>
        </div>

        <div>
          <Label htmlFor="notes">Notes (optional)</Label>
          <TextInput id="notes" value={draft.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Anything else opponents should know" />
        </div>

        <button type="submit" className="btn-primary w-full py-3 text-base">
          Post to Games feed
        </button>
      </form>
    </Modal>
  )
}
