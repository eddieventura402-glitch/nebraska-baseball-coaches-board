import { useState } from 'react'
import Modal from './Modal'
import { Label, TextInput, Select } from './FormField'
import { AGE_GROUPS } from '../data/mockData'

const empty = { ageGroup: '', eventDate: '', complexName: '', fieldLabel: '', fieldAddress: '', city: '', notes: '' }

export default function NewTryoutPostModal({ onClose, onSubmit }) {
  const [draft, setDraft] = useState(empty)
  const set = (field, value) => setDraft((d) => ({ ...d, [field]: value }))

  function handleSubmit(e) {
    e.preventDefault()
    onSubmit({ ...draft, type: 'tryout' })
  }

  return (
    <Modal title="Post a tryout" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="ageGroup" required>Age group</Label>
          <Select id="ageGroup" required value={draft.ageGroup} onChange={(e) => set('ageGroup', e.target.value)}>
            <option value="" disabled>Select...</option>
            {AGE_GROUPS.map((a) => <option key={a} value={a}>{a}</option>)}
          </Select>
        </div>

        <div>
          <Label htmlFor="eventDate" required>Date &amp; time</Label>
          <TextInput id="eventDate" type="datetime-local" required value={draft.eventDate} onChange={(e) => set('eventDate', e.target.value)} />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="complexName" required>Complex / park name</Label>
            <TextInput id="complexName" required value={draft.complexName} onChange={(e) => set('complexName', e.target.value)} placeholder="Lincoln Sports Complex" />
          </div>
          <div>
            <Label htmlFor="fieldLabel">Field / diamond #</Label>
            <TextInput id="fieldLabel" value={draft.fieldLabel} onChange={(e) => set('fieldLabel', e.target.value)} placeholder="Field 5" />
            <p className="mt-1.5 text-sm text-gray-500">Optional — only if the complex has more than one field.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="fieldAddress" required>Address</Label>
            <TextInput id="fieldAddress" required value={draft.fieldAddress} onChange={(e) => set('fieldAddress', e.target.value)} placeholder="Start typing an address..." />
          </div>
          <div>
            <Label htmlFor="city" required>City</Label>
            <TextInput id="city" required value={draft.city} onChange={(e) => set('city', e.target.value)} placeholder="Lincoln" />
          </div>
        </div>

        <div>
          <Label htmlFor="notes">Notes (optional)</Label>
          <TextInput id="notes" value={draft.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Roster spots, what to bring, etc." />
        </div>

        <button type="submit" className="btn-primary w-full py-3 text-base">
          Post to Tryouts feed
        </button>
      </form>
    </Modal>
  )
}
