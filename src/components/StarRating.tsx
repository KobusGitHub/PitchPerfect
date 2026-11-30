import { IonIcon } from '@ionic/react';
import { star, starOutline } from 'ionicons/icons';

export const MAX_STARS = 5;

interface StarRatingProps {
  value: number;
  /** Leave out for a read-only display. */
  onChange?: (value: number) => void;
}

const starLabel = (count: number): string => (count === 1 ? '1 star' : `${count} stars`);

const StarRating: React.FC<StarRatingProps> = ({ value, onChange }) => {
  const counts = Array.from({ length: MAX_STARS }, (_, index) => index + 1);

  if (!onChange) {
    return (
      <span className="star-rating" role="img" aria-label={`${value} out of ${MAX_STARS} stars`}>
        {counts.map((count) => (
          <IonIcon key={count} icon={count <= value ? star : starOutline} aria-hidden="true" />
        ))}
      </span>
    );
  }

  return (
    <div className="star-rating star-rating-input" role="group" aria-label="My rating">
      {counts.map((count) => (
        <button
          key={count}
          type="button"
          aria-label={starLabel(count)}
          aria-pressed={count === value}
          // 0 stars is allowed: tapping the single selected star clears it.
          onClick={() => onChange(count === 1 && value === 1 ? 0 : count)}
        >
          <IonIcon icon={count <= value ? star : starOutline} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
};

export default StarRating;
