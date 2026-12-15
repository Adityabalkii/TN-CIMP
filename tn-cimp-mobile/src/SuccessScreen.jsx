import { IonPage, IonContent, IonButton, IonIcon } from '@ionic/react';
import { checkmarkOutline } from 'ionicons/icons';

export default function SuccessScreen({ trackingId, message, onSubmitAnother, onHome }) {
  return (
    <IonPage>
      <IonContent style={{ '--background': 'var(--tncimp-cream)' }}>
        <div
          style={{
            minHeight: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '32px 24px',
            textAlign: 'center',
          }}
        >
          <div
            className="tncimp-gradient"
            style={{
              width: 84,
              height: 84,
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 24,
              boxShadow: '0 8px 24px rgba(31,107,82,0.25)',
            }}
          >
            <IonIcon icon={checkmarkOutline} style={{ fontSize: 44, color: '#fff' }} />
          </div>

          <h1 style={{ fontFamily: 'var(--tncimp-heading-font)', fontSize: 26, margin: '0 0 10px', color: 'var(--tncimp-green)' }}>
            Submitted successfully
          </h1>
          <p style={{ color: 'var(--tncimp-text-muted)', fontSize: 15, margin: '0 0 24px', lineHeight: 1.5, maxWidth: 320 }}>
            {message}
          </p>

          {trackingId && (
            <div
              style={{
                background: '#ffffff',
                border: '1px solid var(--tncimp-border)',
                borderRadius: 14,
                padding: '14px 24px',
                marginBottom: 36,
              }}
            >
              <p style={{ margin: '0 0 4px', fontSize: 12, fontWeight: 600, letterSpacing: 0.5, color: 'var(--tncimp-text-muted)', textTransform: 'uppercase' }}>
                Tracking ID
              </p>
              <p style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--tncimp-text)', fontFamily: 'monospace', letterSpacing: 1 }}>
                {trackingId}
              </p>
            </div>
          )}

          <IonButton expand="block" className="tncimp-btn-gradient" onClick={onSubmitAnother} style={{ width: '100%', maxWidth: 320, marginBottom: 12 }}>
            Submit Another Report
          </IonButton>
          <IonButton expand="block" fill="clear" onClick={onHome} style={{ width: '100%', maxWidth: 320 }}>
            Back to Home
          </IonButton>
        </div>
      </IonContent>
    </IonPage>
  );
}