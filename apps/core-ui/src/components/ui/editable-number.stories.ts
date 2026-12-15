import type { Meta, StoryObj } from '@storybook/react';
import { fn } from 'storybook/test';
import { EditableNumber } from './editable-number.jsx';

const meta = {
  title: 'UI/EditableNumber',
  component: EditableNumber,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'An editable number component that displays a whole number and allows inline editing when clicked. All inputs are automatically rounded to integers.',
      },
    },
  },
  argTypes: {
    value: {
      control: { type: 'number' },
      description: 'The current number value (always rounded to whole numbers)',
    },
    min: {
      control: { type: 'number' },
      description: 'Minimum allowed value',
    },
    max: {
      control: { type: 'number' },
      description: 'Maximum allowed value',
    },
  },
  args: {
    value: 42,
    onSubmit: fn(),
  },
} satisfies Meta<typeof EditableNumber>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Default state of the editable number component.
 */
export const Default: Story = {};

/**
 * Component with both minimum and maximum constraints.
 */
export const WithRange: Story = {
  args: { value: 25, min: 1, max: 100 },
  parameters: {
    docs: {
      description: {
        story: 'The component enforces a range between 1 and 100.',
      },
    },
  },
};

/**
 * Component in disabled state (when min equals max).
 */
export const Disabled: Story = {
  args: { value: 42, min: 42, max: 42 },
  parameters: {
    docs: {
      description: {
        story:
          'When min and max are equal, the component becomes disabled and non-editable.',
      },
    },
  },
};

/**
 * Component with a negative number.
 */
export const Negative: Story = {
  args: { value: -123 },
};
