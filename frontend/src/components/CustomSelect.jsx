import React from 'react';

export default function CustomSelect({
  id,
  label,
  value,
  onChange,
  options = [],
  placeholder = 'All',
  allowEmpty = true,
  ariaLabel,
}) {
  return (
    <div className="select-wrap">
      {label ? (
        <label className="field-label" htmlFor={id}>
          {label}
        </label>
      ) : null}
      <select
        id={id}
        className="custom-select"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={ariaLabel || label || placeholder}
      >
        {allowEmpty ? <option value="">{placeholder}</option> : null}
        {options.map((opt) => {
          const optVal = typeof opt === 'string' ? opt : opt.value;
          const optLabel = typeof opt === 'string' ? opt : opt.label;
          return (
            <option key={optVal} value={optVal}>
              {optLabel}
            </option>
          );
        })}
      </select>
    </div>
  );
}
