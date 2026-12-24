import { courtsAPI, shopAPI, tournamentsAPI } from '../services/api';

// Fields, options and rules mirror the web app's admin forms.

const minLength = (value, length, message) =>
  value.length < length ? message : null;

const isRealDate = value => {
  const date = new Date(value);
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
};

const checkDate = value =>
  isRealDate(value) ? null : 'Enter a valid date as YYYY-MM-DD';

export const courtForm = {
  buttonLabel: '+ Create court',
  title: 'Create Court',
  submitLabel: 'Publish court',
  successMessage: 'Court created successfully.',
  image: { label: 'Court photo (optional)' },
  fields: [
    {
      name: 'name',
      label: 'Court name',
      placeholder: 'e.g. Center Court Arena - Court 5',
      required: true,
      validate: value =>
        minLength(value, 3, 'Name must be at least 3 characters'),
    },
    {
      name: 'venue',
      label: 'Venue / club location',
      initial: 'Downtown Sports Hub',
      required: true,
    },
    {
      name: 'environment',
      label: 'Environment',
      initial: 'indoor',
      options: [
        { value: 'indoor', label: 'Indoor Climate-Controlled' },
        { value: 'outdoor', label: 'Outdoor Panoramic' },
      ],
    },
    {
      name: 'surface',
      label: 'Court surface',
      initial: 'WPT Panoramic Blue Turf',
      required: true,
    },
  ],
  create: values => courtsAPI.create({ ...values, status: 'Available Now' }),
};

export const productForm = {
  buttonLabel: '+ Create product',
  title: 'Create Product',
  submitLabel: 'Add product',
  successMessage: 'Product created successfully.',
  image: { label: 'Product image', required: true },
  fields: [
    {
      name: 'name',
      label: 'Product name',
      placeholder: 'e.g. Bullpadel Vertex 03 Racket',
      required: true,
      validate: value =>
        minLength(value, 2, 'Name must be at least 2 characters'),
    },
    {
      name: 'category',
      label: 'Category',
      required: true,
      options: ['Rackets', 'Kit Bags', 'Accessories'].map(value => ({
        value,
        label: value,
      })),
    },
    {
      name: 'price',
      label: 'Price (PKR)',
      placeholder: 'e.g. 100',
      keyboardType: 'decimal-pad',
      required: true,
      validate: value =>
        Number(value) > 0 ? null : 'Price must be greater than 0',
    },
    {
      name: 'quantity',
      label: 'Quantity',
      placeholder: 'e.g. 10',
      keyboardType: 'number-pad',
      required: true,
      validate: value =>
        /^\d+$/.test(value) ? null : 'Quantity must be a whole number',
    },
    {
      name: 'description',
      label: 'Description (optional)',
      placeholder: 'Specifications, materials, and features...',
      multiline: true,
    },
  ],
  create: values =>
    shopAPI.createProduct({
      ...values,
      price: Number(values.price),
      quantity: Number(values.quantity),
    }),
};

export const tournamentForm = {
  buttonLabel: '+ Create tournament',
  title: 'Create Tournament',
  submitLabel: 'Create tournament',
  successMessage: 'Tournament created successfully.',
  image: { label: 'Tournament banner (optional)' },
  fields: [
    {
      name: 'title',
      label: 'Tournament title',
      placeholder: 'e.g. Pulse Winter Open 2026',
      maxLength: 100,
      required: true,
      validate: value =>
        minLength(value, 3, 'Title must be at least 3 characters'),
    },
    {
      name: 'description',
      label: 'Description',
      placeholder: 'Describe the format, rules, and schedule...',
      maxLength: 1000,
      multiline: true,
      required: true,
    },
    {
      name: 'startDate',
      label: 'Start date',
      isDate: true,
      required: true,
      validate: checkDate,
    },
    {
      name: 'endDate',
      label: 'End date',
      isDate: true,
      required: true,
      validate: (value, values) =>
        checkDate(value) ||
        (value < values.startDate
          ? 'End date must be on or after the start date'
          : null),
    },
    {
      name: 'category',
      label: 'Category',
      initial: 'knockout',
      options: [
        { value: 'knockout', label: 'Knockout Opens' },
        { value: 'mixed', label: 'Mixed Doubles' },
        { value: 'amateur', label: 'Amateur Series' },
        { value: 'league', label: 'Seasonal Leagues' },
      ],
    },
    {
      name: 'level',
      label: 'Skill level',
      initial: 'open',
      options: [
        { value: 'open', label: 'Open (All Ratings)' },
        { value: 'beginner', label: 'Beginner (1.0 - 2.5)' },
        { value: 'intermediate', label: 'Intermediate (3.0 - 4.0)' },
        { value: 'advanced', label: 'Advanced / Pro (4.5+)' },
      ],
    },
    {
      name: 'venue',
      label: 'Venue',
      placeholder: 'e.g. DHA Phase 6, Karachi',
      maxLength: 255,
      required: true,
    },
    {
      name: 'pin',
      label: 'Map location (optional)',
      isMap: true,
      initial: null,
    },
    {
      name: 'prize',
      label: 'Prize pool',
      initial: 'PKR 100,000 Cash Pool',
      maxLength: 100,
    },
    {
      name: 'entryFee',
      label: 'Entry fee',
      initial: 'PKR 5,000 / team',
      maxLength: 100,
    },
    {
      name: 'maxTeams',
      label: 'Max teams',
      initial: '16',
      keyboardType: 'number-pad',
      required: true,
      validate: value =>
        /^\d+$/.test(value) && Number(value) >= 2 && Number(value) <= 128
          ? null
          : 'Enter a whole number from 2 to 128',
    },
  ],
  create: ({ pin, ...values }) =>
    tournamentsAPI.create({
      ...values,
      ...pin, // latitude and longitude, or nothing without a pin
      startDate: new Date(values.startDate).toISOString(),
      endDate: new Date(values.endDate).toISOString(),
      maxTeams: Number(values.maxTeams),
    }),
};

export const getFormErrors = (form, values, imageUrl) => {
  const errors = {};
  form.fields.forEach(({ name, label, required, validate }) => {
    const value = values[name];
    if (required && !value) {
      errors[name] = `${label} is required`;
    } else if (value && validate) {
      const message = validate(value, values);
      if (message) {
        errors[name] = message;
      }
    }
  });
  if (form.image.required && !imageUrl) {
    errors.image = `${form.image.label} is required`;
  }
  return errors;
};

/** Turns typed digits into YYYY-MM-DD, since number pads have no dash. */
export const formatDateInput = text =>
  text
    .replace(/\D/g, '')
    .slice(0, 8)
    .replace(/^(\d{4})(\d)/, '$1-$2')
    .replace(/^(\d{4}-\d{2})(\d)/, '$1-$2');
