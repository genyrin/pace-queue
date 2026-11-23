# PACE Queue

Offline-first patient queue and prescription manager with **one queue per doctor**.
TypeScript, React, Vite, Tauri 2, SQLite. Built and run from Visual Studio Code, shipped to clinics as installers on GitHub Releases.

Everything runs on the local machine, including the fonts. No network is needed after install.

## Folders

```
pace-queue/
  frontend/                       the React + Vite + TypeScript app
    src/
      screens/                    one folder per screen, each with its own components and stylesheet
        helpdesk/                 Help desk: queue, patients, doctors, settings
          HelpDeskScreen.tsx      sidebar and view switching
          components/             HelpDeskQueue, HelpDeskCheckIn, HelpDeskWaitingItem, HelpDeskTicketPanel,
                                  HelpDeskPatients, HelpDeskPatientForm, HelpDeskPatientDetail,
                                  HelpDeskDoctors, HelpDeskSettings
        doctor/                   Doctor dashboard
          DoctorScreen.tsx
          components/             DoctorHeader, DoctorPicker, DoctorQueueList, DoctorRxPanel, DoctorRxEditor
        patient/                  Patient dashboard
          PatientScreen.tsx       sign-in state, idle sign-out, lockout
          components/             PatientHeader, PatientLogin, PatientRegistration, PatientHome,
                                  PatientInfoPanel, PatientTicketCard, PatientPrescriptions, PatientConcernCard
        queue-tv/                 Queue TV
          QueueTvScreen.tsx
          useCallAnnouncer.ts     banner, chime and spoken call
          components/             TvDoctorCard, TvBanner
      shared/                     used by more than one screen
        db/                       schema.ts, client.ts, repo.ts: every SQL query (runs inside the app window)
        state/store.tsx           app state, actions, notification rules
        lib/                      format, notify, route, screens, stats, options, philhealth
        print/                    prescription sheet and ticket slip
        components/               NotificationBell, Toasts, EntryActions, icons
        styles/                   base.css (shared look), pace-screen.css (doctor and patient frame)
        types.ts
  backend/                        the desktop side: Tauri 2 (Rust), SQLite and notification plugins
    src/                          main.rs, lib.rs
    tauri.conf.json               window, installer and build settings
    capabilities/                 what the app windows may do (SQL, notifications, new windows)
    icons/                        app icons
  .vscode/                        recommended extensions, tasks, debug configs
  .github/workflows/              ci.yml (typecheck and build), release.yml (installers)
```

The SQL code lives in `frontend/src/shared/db` because it runs in the app window and talks to SQLite through the plugin in `backend/`.

## What it does

- **Doctors**: the help desk adds each doctor with what they are assigned for (for example General consultation, Prenatal, Pedia), a room and a ticket code (`A`, `CAR`). There is no specialty field. Mark doctors on or off duty.
- **Queue per doctor**: one tab per on-duty doctor. Check in a patient to a doctor (normal or urgent). Tickets are numbered per doctor per day (`A-001`, `B-001`). "Call next" picks that doctor's urgent patients first, then the longest wait.
- **Patients**: register, search, keep allergies, civil status, occupation, family composition, PhilHealth membership and PhilHealth ID number, see prescription history and reprint. Patients who registered themselves at the kiosk carry a **Kiosk** tag.
- **Prescriptions**: SOAP note, multiple medications, draft or issued, basic allergy name-match warning, printable A5 sheet with the queue number. The prescriber defaults to the doctor on the ticket.
- **Notifications**: toasts, a history that survives restarts, desktop notifications, a chime, urgent check-in alerts, long-wait alerts (default 30 min).
- **Queue TV**, **Doctor dashboard** and **Patient dashboard**: see the next section.
- **Printing**: ticket slip at check-in, prescription on issue, through the system print dialog.

## The screens

Open each from the help desk's sidebar (**Open in its own window**). In the desktop app each opens as its own window, so it can sit on another monitor. In a browser it opens a tab.

| Screen | Browser address | Who uses it |
|---|---|---|
| Help desk | `http://localhost:1420/` | Front desk staff |
| Queue TV | `http://localhost:1420/#/tv` | Waiting room TV |
| Doctor dashboard | `http://localhost:1420/#/doctor` | Each doctor |
| Patient dashboard | `http://localhost:1420/#/patient` | Patients, on a kiosk or tablet |

**Queue TV**: titled "<clinic name> Queueing System", with one card per on-duty doctor and the queue number being served in large type (0 until the first call). Up to four waiting numbers show under it. No patient names are shown. A new call lights the card and shows a banner. Press **S** once to turn on sound (the system will not play sound until someone interacts), after which each call plays a chime and says the number and room aloud. Press **F** for full screen. It re-reads the database every 3 seconds.

**Doctor dashboard**: pick your name first (remembered on that computer; the exit icon switches doctor). **Ongoing Queue** on the left lists each patient with their queue number, their written concern, and Urgent or Allergies tags, with Call next. Select a patient to open the **Rx** card on the right.

The Rx card shows the patient's queue number and background (civil status, occupation, family, PhilHealth), then a **SOAP** note:
- **S, Subjective**: the current condition. It starts with what the patient wrote on their dashboard.
- **O, Objective**: what the doctor observed (vitals, examination).
- **A, Assessment**: the clinical diagnosis.
- **P, Plan**: what the patient should do (treatment, advice, follow-up).

Then the medicines, with the allergy warning. Issuing prints a sheet with the SOAP note, medicines and queue number.

**Patient dashboard**: the patient signs in with their **first name, last name and PhilHealth ID number** (12 digits). The name must match the record that owns that PhilHealth ID.

If they are not registered yet, **Register here** opens a registration form (name, date of birth, sex, phone, civil status, occupation, family composition, allergies, PhilHealth ID). The record is saved straight into the help desk's patient list, tagged **Kiosk**, and the help desk gets a notification. A patient who ticks "I do not have a PhilHealth ID number" is still registered, but cannot sign in on this screen and is told to go to the help desk.

Once signed in: **Personal Information** on the left shows name, age, civil status, occupation, family composition, PhilHealth ID (last four digits only) and allergies, followed by their queue number (with what is being served now and an estimated wait) and their issued prescriptions. On the right, **What are you feeling as of today?** with **Submit concern**: if the patient is not queued yet they pick a doctor (listed with what the doctor is assigned for) and submitting also gets them a queue number; if already queued, it updates what the doctor sees. Patients cannot mark themselves urgent. The screen signs out after 90 seconds idle and locks for 30 seconds after 5 wrong tries. The kiosk window does not load the patient list; it looks up one patient at sign-in.

The sign-in only stops casual browsing on a shared screen. It is not a login system: anyone who knows a person's name and PhilHealth ID can sign in as them.

All screens read the same SQLite file, so they only work together on one computer for now. Windows on other computers have their own separate data.

## Work on it in VS Code

1. Install [Node 20+](https://nodejs.org), [Rust](https://rustup.rs) and the [Tauri 2 system dependencies](https://v2.tauri.app/start/prerequisites/) (on Windows: WebView2 and the MSVC build tools).
2. Open the `pace-queue` folder in VS Code and accept the recommended extensions.
3. In a terminal at the top folder: `npm install` (this also installs `frontend/`).
4. Run it:
   - **Desktop app**: `Terminal > Run Task > app: tauri dev`, or `npm run tauri dev`. The first build compiles Rust and takes a few minutes.
   - **Browser only** (no Rust needed): `Terminal > Run Task > web: dev server`, or press F5 and choose *Debug UI in Chrome/Edge*. In a browser the same SQL runs on sql.js and is saved in `localStorage`. Development only.
5. `Terminal > Run Task > check: typecheck` before committing.

If `npm run tauri dev` says it cannot find the Tauri project, set `TAURI_APP_PATH=backend` in the terminal and run it again.

The real database file is `clinic.db` in the app data folder (on Windows: `%APPDATA%\com.pace.queue`). Open it with the SQLite Viewer extension.

Your own logo: `npx tauri icon path/to/logo.png`, then move the generated icons into `backend/icons` if they land elsewhere.

## Publish for offline download on GitHub

1. Create a GitHub repository and push this folder. After your first successful build, commit `package-lock.json`, `frontend/package-lock.json` and `backend/Cargo.lock`.
2. **CI** runs on every push and pull request. It type-checks and builds the frontend.
3. To release, bump `version` in `package.json` and `backend/tauri.conf.json`, then:
   ```bash
   git tag v0.1.0
   git push origin v0.1.0
   ```
   **Release installers** builds Windows, macOS (Apple silicon and Intel) and Linux installers and attaches them to a **draft** release. Review it under Releases and click *Publish*.
4. Clinics download the installer for their computer from the Releases page. After install it runs with no internet.

Unsigned installers show a warning on Windows and macOS. Code signing is not set up here.

## Before real clinical use

- The allergy check compares drug names to the allergy text. It does not know brand names, drug classes or cross-reactions.
- PhilHealth ID numbers and all patient details are stored unencrypted in the local database file. There is no real login, role separation, audit trail or at-rest encryption yet. Add these before storing real patient records, and check the privacy rules that apply to you.
- Each computer has its own database. Two computers do not share a queue.
- Saving a prescription deletes and re-inserts its items without a database transaction. If the app is killed mid-save, reopen the prescription and save again.
- Test printing on each OS and printer you plan to use.
