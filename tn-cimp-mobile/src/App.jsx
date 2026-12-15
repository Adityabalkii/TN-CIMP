import { useState, useEffect } from 'react';
import { IonApp, IonPage, IonHeader, IonToolbar, IonTitle, IonContent, IonButton, IonIcon } from '@ionic/react';
import { megaphoneOutline, briefcaseOutline, chevronForwardOutline } from 'ionicons/icons';
import CitizenForm from './CitizenForm';
import FieldOfficerForm from './FieldOfficerForm';
import SuccessScreen from './SuccessScreen';

function LogoBadge({ size = 32 }) {
  return (
    <div
      className="tncimp-gradient"
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#fff',
        fontWeight: 700,
        fontSize: size * 0.4,
        flexShrink: 0,
      }}
    >
      TN
    </div>
  );
}

export default function App() {
  const [screen, setScreen] = useState(() => localStorage.getItem('tncimp_screen') || 'home');
  const [successInfo, setSuccessInfo] = useState(null); // { trackingId, message, from: 'citizen' | 'field' }

  useEffect(() => {
    localStorage.setItem('tncimp_screen', screen);
  }, [screen]);

  function handleSuccess(from, trackingId, message) {
    setSuccessInfo({ from, trackingId, message });
    setScreen('success');
  }

  if (screen === 'citizen') {
    return (
      <IonApp>
        <CitizenForm onBack={() => setScreen('home')} onSuccess={(id) => handleSuccess('citizen', id, 'Your complaint has been logged and routed to the right department.')} />
      </IonApp>
    );
  }

  if (screen === 'field') {
    return (
      <IonApp>
        <FieldOfficerForm onBack={() => setScreen('home')} onSuccess={(id) => handleSuccess('field', id, 'Your observation has been logged with location and photo evidence.')} />
      </IonApp>
    );
  }

  if (screen === 'success' && successInfo) {
    return (
      <IonApp>
        <SuccessScreen
          trackingId={successInfo.trackingId}
          message={successInfo.message}
          onSubmitAnother={() => setScreen(successInfo.from)}
          onHome={() => setScreen('home')}
        />
      </IonApp>
    );
  }

  return (
    <IonApp>
      <IonPage>
        <IonHeader>
          <IonToolbar>
            <div slot="start" style={{ display: 'flex', alignItems: 'center', gap: 10, paddingLeft: 12 }}>
              <LogoBadge size={30} />
              <IonTitle style={{ padding: 0, fontWeight: 700, fontSize: 16 }}>Constituency Intelligence Platform</IonTitle>
            </div>
          </IonToolbar>
        </IonHeader>
        <IonContent>
          <div style={{ padding: '32px 20px' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                background: '#fff',
                border: '1px solid var(--tncimp-border)',
                borderRadius: 999,
                padding: '6px 14px',
                marginBottom: 20,
              }}
            >
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--tncimp-orange)', display: 'inline-block' }} />
              <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.6, color: 'var(--tncimp-green)', textTransform: 'uppercase' }}>
                Government of Tamil Nadu
              </span>
            </div>

            <h1 style={{ fontFamily: 'var(--tncimp-heading-font)', fontSize: 32, fontWeight: 700, margin: '0 0 12px', lineHeight: 1.15, letterSpacing: -0.5 }}>
              <span style={{ color: 'var(--tncimp-orange)' }}>Constituency</span>{' '}
              <span style={{ color: '#e9a13a' }}>Intelligence</span>{' '}
              <span style={{ color: 'var(--tncimp-green)' }}>& Management Platform</span>
            </h1>
            <p style={{ color: 'var(--tncimp-text-muted)', fontSize: 15, marginBottom: 32, lineHeight: 1.5 }}>
              Report an issue in your area, or log a field observation.
            </p>

            <div
              className="tncimp-card"
              style={{ marginBottom: 16, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 16, boxShadow: '0 4px 16px rgba(224,122,44,0.10)' }}
              onClick={() => setScreen('citizen')}
            >
              <div
                className="tncimp-gradient"
                style={{ width: 48, height: 48, minWidth: 48, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <IonIcon icon={megaphoneOutline} style={{ fontSize: 24, color: '#fff' }} />
              </div>
              <div style={{ flex: 1 }}>
                <h2 style={{ margin: '0 0 4px', fontSize: 17, fontWeight: 700 }}>Report an Issue</h2>
                <p style={{ margin: 0, color: 'var(--tncimp-text-muted)', fontSize: 13.5, lineHeight: 1.4 }}>
                  Roads, water, electricity, and more.
                </p>
              </div>
              <IonIcon icon={chevronForwardOutline} style={{ fontSize: 20, color: 'var(--tncimp-text-muted)' }} />
            </div>

            <div
              className="tncimp-card"
              style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 16, boxShadow: '0 4px 16px rgba(31,107,82,0.10)' }}
              onClick={() => setScreen('field')}
            >
              <div
                className="tncimp-gradient"
                style={{ width: 48, height: 48, minWidth: 48, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <IonIcon icon={briefcaseOutline} style={{ fontSize: 24, color: '#fff' }} />
              </div>
              <div style={{ flex: 1 }}>
                <h2 style={{ margin: '0 0 4px', fontSize: 17, fontWeight: 700 }}>Field Officer</h2>
                <p style={{ margin: 0, color: 'var(--tncimp-text-muted)', fontSize: 13.5, lineHeight: 1.4 }}>
                  Log an observation with GPS and photo evidence.
                </p>
              </div>
              <IonIcon icon={chevronForwardOutline} style={{ fontSize: 20, color: 'var(--tncimp-text-muted)' }} />
            </div>
          </div>
        </IonContent>
      </IonPage>
    </IonApp>
  );
}