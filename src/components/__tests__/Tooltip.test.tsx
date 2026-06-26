/**
 * Tooltip Component Tests
 *
 * Comprehensive testing suite for tooltip components.
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { View, Text } from 'react-native';
import { Tooltip } from '../Tooltip';
import { TooltipAnchor } from '../TooltipAnchor';
import { TooltipProvider } from '../TooltipProvider';
import { act } from 'react-test-renderer';

describe('Tooltip Component', () => {
  const mockContent = 'This is a tooltip';
  const mockChild = <Text>Hover me</Text>;

  it('renders correctly', () => {
    const { toJSON } = render(
      <Tooltip content={mockContent}>{mockChild}</Tooltip>
    );
    expect(toJSON()).toMatchSnapshot();
  });

  it('renders children', () => {
    const { getByText } = render(
      <Tooltip content={mockContent}>{mockChild}</Tooltip>
    );
    expect(getByText('Hover me')).toBeTruthy();
  });

  it('does not show tooltip initially', () => {
    const { queryByText } = render(
      <Tooltip content={mockContent}>{mockChild}</Tooltip>
    );
    expect(queryByText(mockContent)).toBeNull();
  });

  it('shows tooltip on press in', async () => {
    const { getByText, queryByText } = render(
      <Tooltip content={mockContent} config={{ showDelay: 0 }}>
        {mockChild}
      </Tooltip>
    );

    expect(queryByText(mockContent)).toBeNull();

    const anchor = getByText('Hover me');
    fireEvent(anchor, 'onPressIn');

    await waitFor(() => {
      expect(queryByText(mockContent)).toBeTruthy();
    });
  });

  it('hides tooltip on press out', async () => {
    const { getByText, queryByText } = render(
      <Tooltip content={mockContent} config={{ showDelay: 0, hideDelay: 0 }}>
        {mockChild}
      </Tooltip>
    );

    const anchor = getByText('Hover me');
    fireEvent(anchor, 'onPressIn');

    await waitFor(() => {
      expect(queryByText(mockContent)).toBeTruthy();
    });

    fireEvent(anchor, 'onPressOut');

    await waitFor(() => {
      expect(queryByText(mockContent)).toBeNull();
    });
  });

  it('respects disabled prop', async () => {
    const { getByText, queryByText } = render(
      <Tooltip content={mockContent} disabled={true}>
        {mockChild}
      </Tooltip>
    );

    const anchor = getByText('Hover me');
    fireEvent(anchor, 'onPressIn');

    await waitFor(() => {
      expect(queryByText(mockContent)).toBeNull();
    });
  });

  it('calls onShow callback', async () => {
    const onShow = jest.fn();
    const { getByText } = render(
      <Tooltip content={mockContent} config={{ showDelay: 0 }} onShow={onShow}>
        {mockChild}
      </Tooltip>
    );

    const anchor = getByText('Hover me');
    fireEvent(anchor, 'onPressIn');

    await waitFor(() => {
      expect(onShow).toHaveBeenCalled();
    });
  });

  it('calls onHide callback', async () => {
    const onHide = jest.fn();
    const { getByText } = render(
      <Tooltip
        content={mockContent}
        config={{ showDelay: 0, hideDelay: 0 }}
        onHide={onHide}
      >
        {mockChild}
      </Tooltip>
    );

    const anchor = getByText('Hover me');
    fireEvent(anchor, 'onPressIn');
    fireEvent(anchor, 'onPressOut');

    await waitFor(() => {
      expect(onHide).toHaveBeenCalled();
    });
  });

  it('renders custom content', async () => {
    const customContent = <View><Text>Custom</Text></View>;
    const { getByText, queryByText } = render(
      <Tooltip content={customContent} config={{ showDelay: 0 }}>
        {mockChild}
      </Tooltip>
    );

    const anchor = getByText('Hover me');
    fireEvent(anchor, 'onPressIn');

    await waitFor(() => {
      expect(queryByText('Custom')).toBeTruthy();
    });
  });

  it('uses correct positioning config', async () => {
    const { getByText } = render(
      <Tooltip content={mockContent} config={{ position: 'bottom', showDelay: 0 }}>
        {mockChild}
      </Tooltip>
    );

    const anchor = getByText('Hover me');
    fireEvent(anchor, 'onPressIn');

    await waitFor(() => {
      expect(getByText(mockContent)).toBeTruthy();
    });
  });
});

describe('TooltipAnchor Component', () => {
  it('renders correctly', () => {
    const { toJSON } = render(
      <TooltipAnchor content="Tooltip info">
        <Text>Trigger</Text>
      </TooltipAnchor>
    );
    expect(toJSON()).toMatchSnapshot();
  });

  it('handles press events', () => {
    const onPress = jest.fn();
    const { getByText } = render(
      <TooltipAnchor content="Tooltip info" onPress={onPress}>
        <Text>Trigger</Text>
      </TooltipAnchor>
    );

    fireEvent.press(getByText('Trigger'));
    expect(onPress).toHaveBeenCalled();
  });

  it('respects disabled state', () => {
    const onPress = jest.fn();
    const { getByText } = render(
      <TooltipAnchor content="Tooltip info" onPress={onPress} disabled={true}>
        <Text>Trigger</Text>
      </TooltipAnchor>
    );

    fireEvent.press(getByText('Trigger'));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('TooltipProvider Component', () => {
  it('provides tooltip context', () => {
    const TestComponent = () => {
      const { globalConfig } = require('../TooltipProvider').useTooltipContext();
      return <Text>{JSON.stringify(globalConfig)}</Text>;
    };

    const { getByText } = render(
      <TooltipProvider defaultConfig={{ position: 'bottom' }}>
        <TestComponent />
      </TooltipProvider>
    );

    expect(getByText(/"position":"bottom"/)).toBeTruthy();
  });

  it('merges default config with defaults', () => {
    const TestComponent = () => {
      const { globalConfig } = require('../TooltipProvider').useTooltipContext();
      return <Text>{globalConfig.position}</Text>;
    };

    const { getByText } = render(
      <TooltipProvider defaultConfig={{ position: 'left' }}>
        <TestComponent />
      </TooltipProvider>
    );

    expect(getByText('left')).toBeTruthy();
  });
});

describe('Tooltip Positioning', () => {
  const positions: Array<'top' | 'bottom' | 'left' | 'right' | 'center'> = [
    'top',
    'bottom',
    'left',
    'right',
    'center',
  ];

  positions.forEach((position) => {
    it(`positions tooltip at ${position}`, async () => {
      const { getByText, queryByText } = render(
        <Tooltip content="Content" config={{ position, showDelay: 0 }}>
          <Text>Anchor</Text>
        </Tooltip>
      );

      const anchor = getByText('Anchor');
      fireEvent(anchor, 'onPressIn');

      await waitFor(() => {
        expect(queryByText('Content')).toBeTruthy();
      });
    });
  });
});

describe('Tooltip Variants', () => {
  const variants = ['default', 'info', 'warning', 'error', 'success'];

  variants.forEach((variant) => {
    it(`renders ${variant} variant`, async () => {
      const { getByText, queryByText } = render(
        <Tooltip
          content="Content"
          config={{ variant: variant as any, showDelay: 0 }}
        >
          <Text>Anchor</Text>
        </Tooltip>
      );

      const anchor = getByText('Anchor');
      fireEvent(anchor, 'onPressIn');

      await waitFor(() => {
        expect(queryByText('Content')).toBeTruthy();
      });
    });
  });
});

describe('Tooltip Animations', () => {
  const animations = ['fade', 'scale', 'slide', 'bounce'];

  animations.forEach((animation) => {
    it(`applies ${animation} animation`, async () => {
      const { getByText, queryByText } = render(
        <Tooltip
          content="Content"
          config={{ animation: animation as any, showDelay: 0 }}
        >
          <Text>Anchor</Text>
        </Tooltip>
      );

      const anchor = getByText('Anchor');
      fireEvent(anchor, 'onPressIn');

      await waitFor(() => {
        expect(queryByText('Content')).toBeTruthy();
      });
    });
  });
});

describe('Tooltip Accessibility', () => {
  it('has accessibility label', () => {
    const { getByRole } = render(
      <Tooltip
        content="Content"
        accessibilityLabel="Helpful tooltip"
      >
        <Text>Anchor</Text>
      </Tooltip>
    );

    const button = getByRole('button');
    expect(button.props.accessibilityLabel).toBe('Helpful tooltip');
  });

  it('has accessibility hint', () => {
    const { getByRole } = render(
      <Tooltip
        content="Content"
        accessibilityHint="Press and hold for more info"
      >
        <Text>Anchor</Text>
      </Tooltip>
    );

    const button = getByRole('button');
    expect(button.props.accessibilityHint).toBe('Press and hold for more info');
  });

  it('has button role', () => {
    const { getByRole } = render(
      <Tooltip content="Content">
        <Text>Anchor</Text>
      </Tooltip>
    );

    expect(getByRole('button')).toBeTruthy();
  });
});