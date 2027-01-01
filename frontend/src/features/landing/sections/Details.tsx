import { useT } from '../../../config/language'
import { ArrowRight, Cctv, Cpu, Database, Monitor, Plus } from 'lucide-react'
import { brand } from '../../../config/brand'
import { DemoLink } from '../Landing'
const features = [
  'Human detection',
  'Virtual perimeter monitoring',
  'Multi-camera monitoring',
  'Real-time incident alerts',
  'Evidence management',
  'Camera health monitoring',
  'Offline event synchronization',
  'Role-based access',
  'Audit logs',
  'Incident analytics',
]
const faq = [
  [
    'What does ' + brand.name + ' monitor?',
    brand.name +
      ' is designed to monitor camera views around ballot and EVM storage. Officers define which areas need attention using a polygon on each camera view.',
  ],
  [
    'Does a detection establish authorization?',
    'No. A person crossing a virtual line is a signal for human review. Officers follow their site’s access procedures to determine authorization.',
  ],
  [
    'Can I try the system without a camera?',
    'Yes. Launch Demo uses staged images and simulated events. Try Simulate breach in the overview, then open the incident, assign an officer and record the outcome.',
  ],
  [
    'How is evidence handled?',
    'The demo uses fictional media. A connected deployment requires backend access controls, audit history, protected downloads and an agreed retention policy.',
  ],
  [
    'What is required for live operation?',
    'A FastAPI service, camera streaming gateway and AI engine must be connected. Live service failures never switch you to simulated data.',
  ],
]
export function Details() {
  const t = useT()

  return (
    <>
      <section className="section" id="architecture">
        <div className="eyebrow">{t('System architecture')}</div>
        <h2>{t('From camera to console.')}</h2>
        <p className="section-intro">
          {t('A perimeter crossing moves through four stages before an officer records a decision.')}
        </p>
        <div className="flow">
          {[Cctv, Cpu, Database, Monitor].map((Icon, i) => (
            <div key={i}>
              <Icon size={34} strokeWidth={1.4} />
              <strong>
                {t(['Camera network', 'Detection engine', 'Incident service', 'Command center'][i])}
              </strong>
              <p>
                {t(
                  [
                    'Cameras capture the perimeter.',
                    'The system checks each track against the boundary.',
                    'Events are linked to evidence.',
                    'Officers review and respond.',
                  ][i],
                )}
              </p>
              {i < 3 && <ArrowRight />}
            </div>
          ))}
        </div>
        <div id="features" className="duo">
          <div>
            <div className="eyebrow">{t('Core capabilities')}</div>
            <h3>{t('What you can explore')}</h3>
            <p>
              {t(
                'Demo features use simulated data. Live monitoring and review require connected services.',
              )}
            </p>
          </div>
          <ul>
            {features.map((f, i) => (
              <li key={f}>
                {t(f)}
                <span className="micro">
                  {t(i === 6 ? 'Local queue' : [1, 9].includes(i) ? 'Implemented' : 'Demo')}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="duo">
          <div>
            <div className="eyebrow">{t('Incident response')}</div>
            <h3>{t(brand.secondaryTagline)}</h3>
          </div>
          <ol>
            {[
              'Acknowledge the incident',
              'Assign an officer and investigate',
              'Review evidence and add notes',
              'Resolve or classify as false positive',
            ].map((step, i) => (
              <li key={step}>
                <span className="micro">0{i + 1}</span>
                {t(step)}
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="section showcase" id="dashboard">
        <div className="eyebrow">{t('06 / Dashboard preview')}</div>
        <h2>
          {t('One Command Center.')}
          <br />
          {t('Complete Operational Visibility.')}
        </h2>
        <DemoLink />
        <div className="preview">
          <div className="row between">
            <strong>{t('Live monitoring')}</strong>
            <span className="micro">{t('Simulated feeds')}</span>
          </div>
          <div>
            {[0, 1, 2, 3].map((i) => (
              <figure key={i}>
                <img
                  loading="lazy"
                  src={'/images/cam' + i + '.webp'}
                  alt={t(['Vault', 'Hallway', 'Gate', 'Storage'][i])}
                />
                <figcaption>CAM 0{i + 1}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>
      <section className="section">
        <div className="duo">
          <div>
            <div className="eyebrow">{t('Security and privacy')}</div>
            <h3>{t('Access and accountability')}</h3>
          </div>
          <p>
            {t(
              'Roles separate monitoring, administration and audit tasks. The demo keeps sample records in your tab. Optional webcam previews run locally and stop when closed. Production access and evidence retention depend on backend policies.',
            )}
          </p>
        </div>
        <div className="duo" id="faq">
          <div>
            <div className="eyebrow">{t('FAQ')}</div>
            <h3>{t('Common questions')}</h3>
            <p className="meaning">
              <span lang="hi">{brand.hindiName}</span> ·{' '}
              {t('MAT means vote and KAVACH means protective shield.')}
            </p>
          </div>
          <div>
            {faq.map(([q, a]) => (
              <details key={q}>
                <summary>
                  {t(q)}
                  <Plus size={19} />
                </summary>
                <p>{t(a)}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
export function Closing() {
  const t = useT()

  return (
    <section className="section closing" id="explore">
      <div className="vault-poster" />
      <div className="eyebrow">07 / {brand.name}</div>
      <h2>{t('Every Vote Deserves Protection.')}</h2>
      <p>{t(brand.tagline)}</p>
      <DemoLink closing />
    </section>
  )
}
