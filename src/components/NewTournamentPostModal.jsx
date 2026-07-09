import { useState } from 'react'
import Modal from './Modal'
import { Label, TextInput, Select } from './FormField'
import { AGE_GROUPS, CONTACT_METHODS } from '../data/mockData'

const empty = { title: '', ageGroup: '', teamsNeeded: '', contactOverride: '', signupLink: '', expirationDate: '', notes: '' }

export default function NewTournamentPostModal({ onClose, onSubmit }) {
  const [draft, setDraft] = useState(empty)
  const set = (field, value) => setDraft((d) => ({ ...d, [field]: value }))

  function handleSubmit(e) {
    e.preventDefault()
    onSubmit({
      ...draft,
      type: 'tournament',
      teamsNeeded: Number(draft.teamsNeeded) || 0,
      contactOverride: draft.contactOverride || null,
      signupLink: draft.signupLink || null,
    })
  }

  return (
    <Modal title="Post a tournament" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="title" required>Tournament name</Label>
          <TextInput id="title" required value={draft.title} onChange={(e) => set('title', e.target.value)} placeholder="Omaha Summer Slam" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="ageGroup" required>Age group</Label>
            <Select id="ageGroup" required value={draft.ageGroup} onChange={(e) => set('ageGroup', e.target.value)}>
              <option value="" disabled>Select...</option>
              {AGE_GROUPS.map((a) => <option key={a} value={a}>{a}</option>)}
            </Select>
          </div>
          <div>
            <Label htmlFor="teamsNeeded" required>Teams needed</Label>
            <TextInput id="teamsNeeded" type="number" min="1" required value={draft.teamsNeeded} onChange={(e) => set('teamsNeeded', e.target.value)} placeholder="4" />
          </div>
        </div>

        <div>
          <Label htmlFor="expirationDate" required>Registration deadline</Label>
          <TextInput id="expirationDate" type="date" required value={draft.expirationDate} onChange={(e) => set('expirationDate', e.target.value)} />
          <p className="mt-1.5 text-sm text-gray-500">Set your own expiration — it isn't tied to a single event date.</p>
        </div>

        <div>
          <Label htmlFor="contactOverride">Contact method for this post</Label>
          <Select id="contactOverride" value={draft.contactOverride} onChange={(e) => set('contactOverride', e.target.value)}>
            <option value="">Use my default</option>
            {CONTACT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
          </Select>
        </div>

        <div>
          <Label htmlFor="signupLink">Signup link (optional)</Label>
          <TextInput id="signupLink" type="url" value={draft.signupLink} onChange={(e) => set('signupLink', e.target.value)} placeholder="https://usssa.com/events/register/..." />
          <p className="mt-1.5 text-sm text-gray-500">Where teams go to register — a USSSA event page, form, etc.</p>
        </div>

        <div>
          <Label htmlFor="notes">Details</Label>
          <TextInput id="notes" value={draft.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Pool play format, fees, etc." />
        </div>

        <button type="submit" className="btn-primary w-full py-3 text-base">
          Post to Tournament feed
        </button>
      </form>
    </Modal>
  )
}
