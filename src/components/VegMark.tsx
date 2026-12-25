import React from 'react';

interface VegMarkProps {
  isVeg: boolean;
  showLabel?: boolean;
}

export function VegMark({ isVeg, showLabel = false }: VegMarkProps) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
      <span
        className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border ${
          isVeg ? 'border-[#15803D]' : 'border-[#B91C1C]'
        }`}
        aria-label={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
      >
        {isVeg ? (
          <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" />
        ) : (
          <span
            className="h-0 w-0 border-x-[3.5px] border-b-[6px] border-x-transparent border-b-[#B91C1C]"
          />
        )}
      </span>
      {showLabel && (
        <span className={`text-xs font-medium ${isVeg ? 'text-[#15803D]' : 'text-[#B91C1C]'}`}>
          {isVeg ? 'Veg' : 'Non-Veg'}
        </span>
      )}
    </span>
  );
}
