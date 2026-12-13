import { describe, it, expect, afterEach, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { Button, Badge, Card, CardHeader, CommandPalette, ToastStack, TreeView } from '../src';

afterEach(() => cleanup());

describe('@plugin-web/ui-kit', () => {
  it('renders UI Stacks Button, Badge, Card, and TreeView', () => {
    const onClick = vi.fn();
    render(
      <Card>
        <CardHeader title="Workspace" description="Tokenized card" action={<Badge tone="success">Active</Badge>} />
        <Button onClick={onClick}>Run action</Button>
        <TreeView
          items={[
            { id: 'root', label: 'app/root', children: [{ id: 'child', label: 'welcome/page/home' }] },
          ]}
          defaultExpanded={['root']}
        />
      </Card>,
    );
    expect(screen.getByText('Workspace')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText('welcome/page/home')).toBeInTheDocument();
    screen.getByRole('button', { name: 'Run action' }).click();
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('filters and runs commands in CommandPalette', () => {
    const run = vi.fn();
    const onClose = vi.fn();
    render(
      <CommandPalette
        open
        onClose={onClose}
        commands={[{ id: 'c1', title: 'Export diagram', section: 'Canvas', run }]}
      />,
    );
    screen.getByText('Export diagram').click();
    expect(onClose).toHaveBeenCalledOnce();
    expect(run).toHaveBeenCalledOnce();
  });

  it('renders and dismisses toasts in ToastStack', () => {
    const onDismiss = vi.fn();
    render(
      <ToastStack items={[{ id: 't1', title: 'Saved', message: 'Diagram stored', severity: 'success' }]} onDismiss={onDismiss} />,
    );
    expect(screen.getByText('Diagram stored')).toBeInTheDocument();
    screen.getByRole('button', { name: 'Dismiss notification' }).click();
    expect(onDismiss).toHaveBeenCalledWith('t1');
  });
});
