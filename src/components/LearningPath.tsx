/**
 * LearningPath — the dashboard's centrepiece.
 *
 * The learner's current course drawn as a winding trail of round lesson
 * buttons: finished ones in gold, the next one in blue with a "START" tag,
 * the rest locked, and a trophy at the end. The whole screen answers one
 * question — "what do I tap next?" — and the answer is the blue button.
 *
 * With no course yet, the trail shows the first three things to try instead.
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { BorderRadius, Colors, Spacing } from '@/styles/theme';
import Mascot from '@/components/mascot/Mascot';

export type PathCourse = {
  id: string;
  title: string;
  lessons: number;
  progress: number;
};

type NodeState = 'done' | 'current' | 'locked';
type PathNode = {
  key: string;
  state: NodeState;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  route: string | null;
  trophy?: boolean;
};

const GOLD = '#FFC107';
const GOLD_EDGE = '#D99A00';
const BLUE_EDGE = '#0254B3';
const LOCK = '#E5E5E5';
const LOCK_EDGE = '#C9C9C9';

const NODE = 72;
const ROW = 100;
// Sideways drift of each step, so the trail snakes down the screen.
const DRIFT = [0, 46, 72, 46, 0, -46, -72, -46];
const MAX_LESSON_NODES = 6;

function cleanTitle(title: string): string {
  return String(title ?? '').replace(/\s+/g, ' ').trim();
}

function buildCourseNodes(course: PathCourse): { nodes: PathNode[]; current: number; total: number; done: number } {
  const total = Math.max(1, Math.floor(course.lessons) || 1);
  const pct = Math.min(100, Math.max(0, Number(course.progress) || 0));
  const done = Math.min(total, Math.floor((pct / 100) * total));
  const route = `/course/detail/${course.id}`;

  // Show a window of lessons around the one that is up next.
  const first = Math.max(0, Math.min(done - 1, total - MAX_LESSON_NODES));
  const last = Math.min(total, first + MAX_LESSON_NODES);
  const nodes: PathNode[] = [];
  for (let i = first; i < last; i++) {
    const state: NodeState = i < done ? 'done' : i === done ? 'current' : 'locked';
    nodes.push({
      key: `lesson-${i}`,
      state,
      icon: state === 'done' ? 'checkmark' : state === 'current' ? 'play' : 'lock-closed',
      label: `Lesson ${i + 1}${state === 'done' ? ', finished' : state === 'current' ? ', up next' : ', locked'}`,
      route: state === 'locked' ? null : route,
    });
  }
  if (last === total) {
    const finished = done >= total;
    nodes.push({
      key: 'trophy',
      state: finished ? 'current' : 'locked',
      icon: 'trophy',
      label: finished ? 'Course finished. Open your certificate.' : 'Course trophy, locked',
      route: finished ? route : null,
      trophy: true,
    });
  }
  return { nodes, current: nodes.findIndex((n) => n.state === 'current'), total, done };
}

const STARTER_NODES: PathNode[] = [
  { key: 'course', state: 'current', icon: 'book', label: 'Create your first course', route: '/course/create' },
  { key: 'quiz', state: 'locked', icon: 'create', label: 'Take a quick quiz', route: '/quiz' },
  { key: 'ask', state: 'locked', icon: 'chatbubble-ellipses', label: 'Ask a question', route: '/ai-helper' },
  { key: 'trophy', state: 'locked', icon: 'trophy', label: 'First trophy, locked', route: null, trophy: true },
];

function Node({
  node,
  onOpen,
  testID,
}: {
  node: PathNode;
  onOpen: (route: string) => void;
  testID?: string;
}) {
  const palette =
    node.state === 'done'
      ? { face: GOLD, edge: GOLD_EDGE, icon: '#FFFFFF' }
      : node.state === 'current'
        ? { face: Colors.primary, edge: BLUE_EDGE, icon: '#FFFFFF' }
        : { face: LOCK, edge: LOCK_EDGE, icon: '#AFAFAF' };
  return (
    <Pressable
      testID={testID}
      disabled={!node.route}
      onPress={() => {
        if (!node.route) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onOpen(node.route);
      }}
      accessibilityRole="button"
      accessibilityLabel={node.label}
      accessibilityState={{ disabled: !node.route }}
      style={({ pressed }) => [
        styles.node,
        { backgroundColor: palette.face, borderBottomColor: palette.edge },
        // The thick lower edge flattens while pressed, like a key going down.
        pressed && styles.nodePressed,
        node.state === 'current' && styles.nodeCurrent,
      ]}
    >
      <Ionicons name={node.icon} size={node.trophy ? 30 : 28} color={palette.icon} />
    </Pressable>
  );
}

export default function LearningPath({
  course,
  onOpen,
}: {
  course: PathCourse | null;
  onOpen: (route: string) => void;
}) {
  const built = course ? buildCourseNodes(course) : null;
  const nodes = built ? built.nodes : STARTER_NODES;
  const current = built ? built.current : 0;
  const finished = !!built && built.done >= built.total;

  const eyebrow = course
    ? finished
      ? 'COURSE COMPLETE'
      : `LESSON ${Math.min(built!.done + 1, built!.total)} OF ${built!.total}`
    : 'START HERE';
  const title = course ? cleanTitle(course.title) : 'Build your first course';

  // The mascot stands beside the next step, on the roomier side of the trail.
  const anchor = current >= 0 ? current : 0;
  const mascotOnLeft = DRIFT[anchor % DRIFT.length] >= 0;

  return (
    <View style={styles.wrap}>
      <Pressable
        style={({ pressed }) => [styles.banner, pressed && styles.bannerPressed]}
        onPress={() => onOpen(course ? `/course/detail/${course.id}` : '/course/create')}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${eyebrow.toLowerCase()}. Open course.`}
      >
        <View style={styles.bannerText}>
          <Text style={styles.bannerEyebrow}>{eyebrow}</Text>
          <Text style={styles.bannerTitle} numberOfLines={2}>
            {title}
          </Text>
        </View>
        <View style={styles.bannerButton}>
          <Ionicons name={course ? 'list' : 'add'} size={22} color="#FFFFFF" />
        </View>
      </Pressable>

      <View style={[styles.trail, { height: nodes.length * ROW + 28 }]}>
        {nodes.map((node, i) => {
          const isCurrent = i === current;
          return (
            <View
              key={node.key}
              style={[styles.step, { top: 28 + i * ROW, transform: [{ translateX: DRIFT[i % DRIFT.length] }] }]}
            >
              {isCurrent && (
                <View style={styles.startTag} pointerEvents="none">
                  <Text style={styles.startTagText}>{finished ? 'DONE' : 'START'}</Text>
                  <View style={styles.startTagTail} />
                </View>
              )}
              <Node
                node={node}
                onOpen={onOpen}
                testID={isCurrent ? 'dashboard-next-up' : undefined}
              />
              {!course && <Text style={styles.stepLabel}>{node.trophy ? '' : node.label}</Text>}
            </View>
          );
        })}

        <View
          pointerEvents="none"
          style={[
            styles.mascot,
            { top: 28 + anchor * ROW - 14 },
            mascotOnLeft ? styles.mascotLeft : styles.mascotRight,
          ]}
        >
          <Mascot mood={finished ? 'cheer' : 'wave'} size={104} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginBottom: Spacing.lg,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.lg,
    borderBottomWidth: 5,
    borderBottomColor: BLUE_EDGE,
    paddingVertical: Spacing.md,
    paddingLeft: Spacing.md,
    paddingRight: Spacing.sm,
  },
  bannerPressed: {
    borderBottomWidth: 2,
    marginTop: 3,
  },
  bannerText: {
    flex: 1,
    paddingRight: Spacing.sm,
  },
  bannerEyebrow: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 12,
    letterSpacing: 1,
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 2,
  },
  bannerTitle: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 20,
    lineHeight: 25,
    color: '#FFFFFF',
  },
  bannerButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Capped and centred so the mascot stays beside the trail on tablets.
  trail: {
    marginTop: Spacing.sm,
    width: '100%',
    maxWidth: 380,
    alignSelf: 'center',
  },
  step: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  node: {
    width: NODE,
    height: NODE - 6,
    borderRadius: NODE / 2,
    borderBottomWidth: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodePressed: {
    borderBottomWidth: 2,
    marginTop: 5,
  },
  // A pale ring marks the step that is up next.
  nodeCurrent: {
    outlineWidth: 5,
    outlineColor: Colors.primaryLight,
    outlineOffset: 4,
  },
  startTag: {
    position: 'absolute',
    top: -30,
    zIndex: 2,
    backgroundColor: Colors.background.secondary,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 5,
    alignItems: 'center',
  },
  startTagText: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 13,
    letterSpacing: 1,
    color: Colors.primary,
  },
  startTagTail: {
    position: 'absolute',
    bottom: -7,
    width: 10,
    height: 10,
    backgroundColor: Colors.background.secondary,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: Colors.ui.border,
    transform: [{ rotate: '45deg' }],
  },
  stepLabel: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 13,
    color: Colors.text.secondary,
    marginTop: 4,
  },
  mascot: {
    position: 'absolute',
  },
  mascotLeft: {
    left: 0,
  },
  mascotRight: {
    right: 0,
  },
});
