import { ageFrom, fullName } from '../../../shared/lib/format';
import { maskPin } from '../../../shared/lib/philhealth';
import type { Patient } from '../../../shared/types';

/** "Personal Information": who the patient is, with PhilHealth ID shown masked. */
export function PatientInfoPanel({ patient }: { patient: Patient }) {
  return (
    <section>
      <h2 className="pace-h">Personal Information</h2>
      <dl className="info">
        <dt>Name:</dt>
        <dd>{fullName(patient)}</dd>
        <dt>Age:</dt>
        <dd>{ageFrom(patient.birth_date) || 'Not recorded'}</dd>
        <dt>Civil status:</dt>
        <dd>{patient.civil_status || 'Not recorded'}</dd>
        <dt>Occupation:</dt>
        <dd>{patient.occupation || 'Not recorded'}</dd>
        <dt>Family composition:</dt>
        <dd>{patient.family_composition || 'Not recorded'}</dd>
        <dt>PhilHealth ID:</dt>
        <dd>{patient.philhealth_no ? maskPin(patient.philhealth_no) : patient.philhealth_member ? 'Member, number not on file' : 'Not a member'}</dd>
        <dt>Allergies:</dt>
        <dd>{patient.allergies || 'None recorded'}</dd>
      </dl>
      <p className="muted">To change any of this, please tell the help desk.</p>
    </section>
  );
}
