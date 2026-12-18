import type { Meta, StoryObj } from '@storybook/react';
import StarRatingSelector from './StarRating';

const meta = {
  title: 'Components/StarRating',
  component: StarRatingSelector,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
} satisfies Meta<typeof StarRatingSelector>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithCourse: Story = {
  args: {
    course: {
      title: 'Modern Tailoring',
      instructorName: 'Amina Adeleke',
      lessonCount: 18,
    },
    ratingCounts: [3, 5, 14, 32, 61],
  },
};

export const PreSelected: Story = {
  args: {
    ...WithCourse.args,
    defaultValue: 4,
  },
};
