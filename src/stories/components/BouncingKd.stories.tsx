import type { Meta, StoryObj } from '@storybook/react-vite';
import React from 'react';
import BouncingKd from '../../components/fridge/BouncingKd';
import { useBouncingKdContext } from '../../contexts/BouncingKdContext';

const meta = {
  title: 'Components/Fridge/BouncingKd',
  component: BouncingKd,
  parameters: {
    layout: 'centered',
    backgrounds: {
      default: 'light',
    },
  },
  argTypes: {
    isBouncing: {
      control: 'boolean',
      description: 'Controls whether the KD is bouncing or static',
    },
    initialPosition: {
      control: 'object',
      description: 'Initial position of the KD (x, y coordinates)',
    },
  },
} satisfies Meta<typeof BouncingKd>;

export default meta;
type Story = StoryObj<typeof BouncingKd>;

function WithProviderDemo() {
  const { spawnBouncingKd, clearAllBouncingKds } = useBouncingKdContext();

  const handleSpawn = () => {
    spawnBouncingKd({
      x: Math.random() * 400,
      y: Math.random() * 300,
    });
  };

  return (
    <div
      style={{
        position: 'relative',
        width: '500px',
        height: '400px',
        backgroundColor: '#f0f0f0',
        border: '2px solid #ccc',
        borderRadius: '8px',
        overflow: 'hidden',
      }}
    >
      <div style={{ position: 'absolute', top: '10px', left: '10px', zIndex: 1000, display: 'flex', gap: '10px' }}>
        <button
          type="button"
          onClick={handleSpawn}
          style={{
            padding: '8px 16px',
            backgroundColor: '#0066d6',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
          }}
        >
          Spawn Bouncing KD
        </button>
        <button
          type="button"
          onClick={clearAllBouncingKds}
          style={{
            padding: '8px 16px',
            backgroundColor: '#c82333',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
          }}
        >
          Clear All
        </button>
      </div>
      <div style={{ position: 'absolute', bottom: '10px', left: '10px', color: '#596168', fontSize: '12px' }}>
        Click &quot;Spawn Bouncing KD&quot; to add bouncing KDs. Press &quot;Clear All&quot; to remove them.
      </div>
    </div>
  );
}

function MultipleBouncingDemo() {
  const { spawnBouncingKd, clearAllBouncingKds } = useBouncingKdContext();

  const handleSpawnMultiple = React.useCallback(() => {
    for (let i = 0; i < 3; i++) {
      spawnBouncingKd({
        x: Math.random() * 400,
        y: Math.random() * 300,
      });
    }
  }, [spawnBouncingKd]);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      handleSpawnMultiple();
    }, 1000);
    return () => clearTimeout(timer);
  }, [handleSpawnMultiple]);

  return (
    <div
      style={{
        position: 'relative',
        width: '500px',
        height: '400px',
        backgroundColor: '#e8f4f8',
        border: '2px solid #17a2b8',
        borderRadius: '8px',
        overflow: 'hidden',
      }}
    >
      <div style={{ position: 'absolute', top: '10px', left: '10px', zIndex: 1000, display: 'flex', gap: '10px' }}>
        <button
          type="button"
          onClick={handleSpawnMultiple}
          style={{
            padding: '8px 16px',
            backgroundColor: '#117a8b',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
          }}
        >
          Spawn 3 KDs
        </button>
        <button
          type="button"
          onClick={clearAllBouncingKds}
          style={{
            padding: '8px 16px',
            backgroundColor: '#c82333',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
          }}
        >
          Clear All
        </button>
      </div>
      <div style={{ position: 'absolute', bottom: '10px', left: '10px', color: '#596168', fontSize: '12px' }}>
        This demo shows multiple bouncing KDs. They will auto-generate on load.
      </div>
    </div>
  );
}

function EscapeKeyDemoView() {
  const { spawnBouncingKd, clearAllBouncingKds } = useBouncingKdContext();

  const handleSpawn = React.useCallback(() => {
    spawnBouncingKd({
      x: Math.random() * 400,
      y: Math.random() * 300,
    });
  }, [spawnBouncingKd]);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      handleSpawn();
    }, 500);
    return () => clearTimeout(timer);
  }, [handleSpawn]);

  return (
    <div
      style={{
        position: 'relative',
        width: '500px',
        height: '400px',
        backgroundColor: '#fff3cd',
        border: '2px solid #ffc107',
        borderRadius: '8px',
        overflow: 'hidden',
      }}
    >
      <div style={{ position: 'absolute', top: '10px', left: '10px', zIndex: 1000, display: 'flex', gap: '10px' }}>
        <button
          type="button"
          onClick={handleSpawn}
          style={{
            padding: '8px 16px',
            backgroundColor: '#ffc107',
            color: '#1a1a1a',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
          }}
        >
          Spawn KD
        </button>
        <button
          type="button"
          onClick={clearAllBouncingKds}
          style={{
            padding: '8px 16px',
            backgroundColor: '#c82333',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
          }}
        >
          Clear All
        </button>
      </div>
      <div
        style={{
          position: 'absolute',
          bottom: '10px',
          left: '10px',
          color: '#664d03',
          fontSize: '14px',
          fontWeight: 'bold',
        }}
      >
        Tip: Press the &quot;Escape&quot; key to clear all bouncing KDs!
      </div>
    </div>
  );
}

export const Bouncing: Story = {
  args: {
    isBouncing: true,
    initialPosition: { x: 50, y: 50 },
  },
  parameters: {
    backgrounds: {
      default: 'dark',
    },
  },
};

export const Static: Story = {
  args: {
    isBouncing: false,
    initialPosition: { x: 100, y: 100 },
  },
};

export const CustomPosition: Story = {
  args: {
    isBouncing: true,
    initialPosition: { x: 200, y: 150 },
  },
};

export const WithProvider: Story = {
  render: () => <WithProviderDemo />,
  parameters: {
    backgrounds: {
      default: 'light',
    },
  },
};

export const MultipleBouncing: Story = {
  render: () => <MultipleBouncingDemo />,
  parameters: {
    backgrounds: {
      default: 'light',
    },
  },
};

export const EscapeKeyDemo: Story = {
  render: () => <EscapeKeyDemoView />,
  parameters: {
    backgrounds: {
      default: 'light',
    },
  },
};
