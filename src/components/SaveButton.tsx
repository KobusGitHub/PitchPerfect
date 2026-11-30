import { IonButton, IonSpinner } from '@ionic/react';

interface SaveButtonProps {
  saving: boolean;
  disabled: boolean;
  onClick: () => void;
}

/** The form's Save button. Shows a spinner while the save is in progress. */
const SaveButton: React.FC<SaveButtonProps> = ({ saving, disabled, onClick }) => (
  <IonButton expand="block" className="camp-primary" disabled={disabled || saving} onClick={onClick}>
    {saving ? (
      <>
        <IonSpinner name="crescent" className="save-spinner" aria-hidden="true" />
        Saving...
      </>
    ) : (
      'Save'
    )}
  </IonButton>
);

export default SaveButton;
