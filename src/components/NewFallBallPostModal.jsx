import { useState } from 'react'
import Modal from './Modal'
import { Label, TextInput, Select, HelperText } from './FormField'
import { AGE_GROUPS, DIVISIONS, REGIONS } from '../data/mockData'

const empty = {
  ageGroup: '',
  division: '',
  region: '',
  city: '',
  eventDate: '',
  expirationDate: '',
  notes: '',
}

export default function NewFallBallPostModal({ onClose, onSubmit }) {
  const [draft, setDraft] = useState(empty)
  const set = (field, value) => setDraft((d) => ({ ...d, [field]: value }))

  function handleSubmit(e) {
    e.preventDefault()
    onSubmit({
      ...draft,
      type: 'fallball',
      expirationDate: draft.expirationDate || '',
    })
  }

  return (
    <Modal title="Post fall ball spots" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-md border border-[var(--color-accent)]/20 bg-[rgba(214,31,44,0.05)] p-4 text-sm leading-6 text-[var(--color-fg)]">
          Coaches should know this before posting: contact info is visible in the Fall Ball section to approved
          members so they can reach out directly about open roster spots.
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
            <Label htmlFor="eventDate">First workout / tryout date</Label>
            <TextInput id="eventDate" type="datetime-local" value={draft.eventDate} onChange={(e) => set('eventDate', e.target.value)} />
          </div>
          <div>
            <Label htmlFor="expirationDate" required>Post expires</Label>
            <TextInput id="expirationDate" type="date" required value={draft.expirationDate} onChange={(e) => set('expirationDate', e.target.value)} />
            <HelperText>Set the date when you want this opening removed from the board.</HelperText>
          </div>
        </div>

        <div>
          <Label htmlFor="notes" required>Roster spot details</Label>
          <TextInput
            id="notes"
            required
            value={draft.notes}
            onChange={(e) => set('notes', e.target.value)}
            placeholder="Positions needed, commitment level, practice notes, etc."
          />
        </div>

        <button type="submit" className="btn-primary w-full py-3 text-base">
          Post to Fall Ball
        </button>
      </form>
    </Modal>
  )
}
