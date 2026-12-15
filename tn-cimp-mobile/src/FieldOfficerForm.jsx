import { useState, useEffect } from 'react';
import {
  IonPage, IonHeader, IonToolbar, IonTitle, IonContent,
  IonItem, IonLabel, IonTextarea, IonSelect, IonSelectOption,
  IonButton, IonIcon, IonImg, IonToast, IonSpinner, IonNote,
} from '@ionic/react';
import { camera, locationOutline, homeOutline, documentTextOutline, briefcaseOutline } from 'ionicons/icons';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Geolocation } from '@capacitor/geolocation';
import { supabase } from './lib/supabase';
import { classifyByRules } from './lib/classifier';
import { CONSTITUENCIES, DISTRICT } from './lib/constants';

const MAIN_APP_URL = import.meta.env.VITE_MAIN_APP_URL;
const STORAGE_KEY = 'tncimp_field_draft';

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(base64) {
  return fetch(base64).then(res => res.blob());
}

const fieldStyle = { '--background': '#ffffff', '--border-radius': '14px', '--padding-start': '14px' };

export default function FieldOfficerForm({ onBack, onSuccess }) {
  const [constituency, setConstituency] = useState('');
  const [ward, setWard] = useState('');
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState(null);
  const [coords, setCoords] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return;
    try {
      const draft = JSON.parse(saved);
      setConstituency(draft.constituency || '');
      setWard(draft.ward || '');
      setText(draft.text || '');
      if (draft.coords) setCoords(draft.coords);
      if (draft.photoBase64) {
        setPhoto({ webPath: draft.photoBase64, blob: null });
      }
    } catch {
      // Ignore a corrupted/unreadable draft rather than crashing the form.
    }
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    const existing = saved ? JSON.parse(saved) : {};
    const draft = { ...existing, constituency, ward, text, coords };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  }, [constituency, ward, text, coords]);

  async function takePhoto() {
    const photoResult = await Camera.getPhoto({
      resultType: CameraResultType.Uri,
      source: CameraSource.Camera,
      quality: 80,
    });
    const blob = await (await fetch(photoResult.webPath)).blob();
    setPhoto({ webPath: photoResult.webPath, blob });

    const base64 = await blobToBase64(blob);
    const saved = localStorage.getItem(STORAGE_KEY);
    const draft = saved ? JSON.parse(saved) : {};
    draft.photoBase64 = base64;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  }

  async function captureLocation() {
    setGettingLocation(true);
    try {
      const position = await Geolocation.getCurrentPosition();
      setCoords({ lat: position.coords.latitude, lng: position.coords.longitude });
    } catch (err) {
      setToast(`Couldn't get location: ${err.message}`);
    } finally {
      setGettingLocation(false);
    }
  }

  async function handleSubmit() {
    if (!text || !constituency || !coords) {
      setToast('Please fill in the observation, constituency, and capture location.');
      return;
    }
    setSubmitting(true);
    try {
      let photo_url = null;
      if (photo) {
        const uploadBlob = photo.blob || await base64ToBlob(photo.webPath);
        const fileName = `field-${Date.now()}.jpeg`;
        const { error: uploadError } = await supabase.storage
          .from('report-photos')
          .upload(fileName, uploadBlob, { contentType: 'image/jpeg' });
        if (uploadError) throw uploadError;

        const { data: publicUrlData } = supabase.storage
          .from('report-photos')
          .getPublicUrl(fileName);
        photo_url = publicUrlData.publicUrl;
      }

      const { category, severity, department_id } = classifyByRules(text);

      const { data: inserted, error: insertError } = await supabase
        .from('reports')
        .insert({
          source: 'field_officer',
          district: DISTRICT,
          ward: ward || null,
          constituency,
          lat: coords.lat,
          lng: coords.lng,
          raw_text: text,
          photo_url,
          category,
          severity,
          department_id,
          classified_by: 'rules',
          status: 'open',
        })
        .select()
        .single();

      if (insertError) throw insertError;

      if (MAIN_APP_URL) {
        fetch(`${MAIN_APP_URL}/api/classify-ai`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: inserted.id }),
        }).catch(() => {});
      }

      setConstituency(''); setWard(''); setText('');
      setPhoto(null); setCoords(null);
      localStorage.removeItem(STORAGE_KEY);

      onSuccess(inserted.id.slice(0, 8));
    } catch (err) {
      setToast(`Something went wrong: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  }

  const labelStyle = {
    fontSize: 13,
    fontWeight: 600,
    color: 'var(--tncimp-text)',
    marginBottom: 8,
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  };

  const inputWrapStyle = {
    marginBottom: 20,
  };

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar style={{ '--background': 'var(--tncimp-cream)' }}>
          <IonButton slot="start" fill="clear" onClick={onBack}>← Back</IonButton>
          <IonTitle style={{ fontFamily: 'var(--tncimp-heading-font)', fontWeight: 600 }}>
            Field Observation
          </IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent style={{ '--background': 'var(--tncimp-cream)' }}>
        <div style={{ padding: '24px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 28 }}>
            <div
              className="tncimp-gradient"
              style={{ width: 46, height: 46, minWidth: 46, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <IonIcon icon={briefcaseOutline} style={{ fontSize: 23, color: '#fff' }} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: 19 }}>Log an observation</h2>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--tncimp-text-muted)' }}>
                With GPS location and photo evidence
              </p>
            </div>
          </div>

          <div style={inputWrapStyle}>
            <label style={labelStyle}><IonIcon icon={locationOutline} />Constituency</label>
            <IonSelect
              style={fieldStyle}
              value={constituency}
              placeholder="Select your constituency"
              onIonChange={e => setConstituency(e.detail.value)}
              fill="outline"
              interface="action-sheet"
            >
              {CONSTITUENCIES.map(c => <IonSelectOption key={c} value={c}>{c}</IonSelectOption>)}
            </IonSelect>
          </div>
          <div style={inputWrapStyle}>
            <label style={labelStyle}><IonIcon icon={homeOutline} />Ward (optional)</label>
            <IonTextarea
              style={fieldStyle}
              rows={1}
              value={ward}
              onIonChange={e => setWard(e.detail.value)}
              fill="outline"
              placeholder="Ward number or name"
            />
          </div>
          <div style={{ marginBottom: 24 }}>
            <label style={labelStyle}><IonIcon icon={documentTextOutline} />Observation</label>
            <IonTextarea
              style={fieldStyle}
              rows={4}
              value={text}
              onIonChange={e => setText(e.detail.value)}
              fill="outline"
              placeholder="Describe what you observed on-site"
            />
          </div>

          <IonButton
            expand="block"
            fill="outline"
            onClick={captureLocation}
            disabled={gettingLocation}
            style={{ marginBottom: 8 }}
          >
            <IonIcon slot="start" icon={locationOutline} />
            {gettingLocation ? 'Getting location...' : coords ? 'Location Captured' : 'Capture Location'}
          </IonButton>
          {coords && (
            <IonNote style={{ display: 'block', textAlign: 'center', marginBottom: 12, color: 'var(--tncimp-text-muted)', fontSize: 13 }}>
              Lat: {coords.lat.toFixed(5)}, Lng: {coords.lng.toFixed(5)}
            </IonNote>
          )}

          <IonButton expand="block" fill="outline" onClick={takePhoto} style={{ marginBottom: 12 }}>
            <IonIcon slot="start" icon={camera} />
            {photo ? 'Retake Photo' : 'Add Photo'}
          </IonButton>
          {photo && (
            <IonImg
              src={photo.webPath}
              style={{ borderRadius: 16, overflow: 'hidden', marginBottom: 20 }}
            />
          )}

          <IonButton expand="block" className="tncimp-btn-gradient" onClick={handleSubmit} disabled={submitting}>
            {submitting ? <IonSpinner name="dots" /> : 'Submit Report'}
          </IonButton>
        </div>

        <IonToast
          isOpen={!!toast}
          message={toast}
          duration={3000}
          onDidDismiss={() => setToast('')}
        />
      </IonContent>
    </IonPage>
  );
}