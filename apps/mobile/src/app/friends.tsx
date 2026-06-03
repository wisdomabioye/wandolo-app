// Friends screen (Phase V social). Claim a handle, add friends by username,
// and accept/decline/cancel/remove. One query (useFriends) backs all sections;
// mutations invalidate it so the lists stay in sync.

import { Stack } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { Users } from 'lucide-react-native';
import type { FriendEntry, FriendProfile } from '@wandolo/shared';
import { AppImage } from '@/components/app-image';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { Skeleton } from '@/components/skeleton';
import { Body, Caption, Title3 } from '@/components/typography';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import {
  useFriends,
  useRemoveFriend,
  useRespondFriendRequest,
  useSendFriendRequest,
} from '@/query/hooks/useFriends';
import { useUpdateProfile } from '@/query/hooks/useProgressStats';
import { useAuthStore } from '@/stores/auth';

function displayLabel(p: FriendProfile): string {
  return p.displayName ?? (p.username ? `@${p.username}` : 'Explorer');
}

function Avatar({ url }: { url: string | null }): React.ReactElement {
  const { theme } = useUnistyles();
  const size = 40;
  const style = { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.colors.surface.inset };
  return url ? <AppImage source={{ uri: url }} style={style} /> : <View style={style} />;
}

export default function FriendsScreen(): React.ReactElement {
  const { theme } = useUnistyles();
  const user = useAuthStore((s) => s.user);
  const { data, isLoading, isError, refetch } = useFriends(Boolean(user));
  const { refreshing, onRefresh } = usePullRefresh(refetch);

  const send = useSendFriendRequest();
  const respond = useRespondFriendRequest();
  const remove = useRemoveFriend();
  const updateProfile = useUpdateProfile();

  const [handleInput, setHandleInput] = useState('');
  const [addInput, setAddInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const inputStyle = {
    flex: 1,
    paddingHorizontal: theme.spacing.base,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.card,
    backgroundColor: theme.colors.surface.inset,
    color: theme.colors.content.primary,
  } as const;

  async function claimHandle(): Promise<void> {
    setError(null);
    try {
      await updateProfile.mutateAsync({ username: handleInput.trim() });
      setHandleInput('');
      await refetch();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not claim that handle.');
    }
  }

  async function addFriend(): Promise<void> {
    setError(null);
    try {
      await send.mutateAsync(addInput.trim());
      setAddInput('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send that request.');
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.surface.background }} edges={['top']}>
      <Stack.Screen options={{ headerShown: true, title: 'Friends' }} />

      {isLoading ? (
        <View style={{ padding: theme.spacing.base, gap: theme.spacing.sm }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} width="100%" height={56} borderRadius={theme.radius.card} />
          ))}
        </View>
      ) : isError || !data ? (
        <ErrorState {...ERROR_STATE_PRESETS.networkError} action={{ label: 'Retry', onPress: () => void refetch() }} />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: theme.spacing.base, gap: theme.spacing.base }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          keyboardShouldPersistTaps="handled"
        >
          {error ? <Caption style={{ color: theme.colors.feedback.danger.text }}>{error}</Caption> : null}

          {data.username === null ? (
            <Card style={{ gap: theme.spacing.sm }}>
              <Title3>Claim your handle</Title3>
              <Body>Pick a unique @username so friends can find you.</Body>
              <View style={{ flexDirection: 'row', gap: theme.spacing.sm, alignItems: 'center' }}>
                <TextInput
                  value={handleInput}
                  onChangeText={setHandleInput}
                  placeholder="username"
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholderTextColor={theme.colors.content.tertiary}
                  style={inputStyle}
                />
                <Button label="Claim" onPress={() => void claimHandle()} loading={updateProfile.isPending} disabled={handleInput.trim().length < 3} />
              </View>
            </Card>
          ) : (
            <Card style={{ gap: theme.spacing.sm }}>
              <Caption>You are @{data.username}</Caption>
              <View style={{ flexDirection: 'row', gap: theme.spacing.sm, alignItems: 'center' }}>
                <TextInput
                  value={addInput}
                  onChangeText={setAddInput}
                  placeholder="Add by username"
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholderTextColor={theme.colors.content.tertiary}
                  style={inputStyle}
                />
                <Button label="Add" onPress={() => void addFriend()} loading={send.isPending} disabled={addInput.trim().length < 3} />
              </View>
            </Card>
          )}

          {data.incoming.length > 0 ? (
            <View style={{ gap: theme.spacing.sm }}>
              <Title3>Requests</Title3>
              {data.incoming.map((r: FriendEntry) => (
                <Card key={r.friendshipId} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
                  <Avatar url={r.user.avatarUrl} />
                  <Body style={{ flex: 1 }}>{displayLabel(r.user)}</Body>
                  <Button label="Accept" onPress={() => void respond.mutate({ friendshipId: r.friendshipId, action: 'accept' })} />
                  <Button label="Decline" variant="ghost" onPress={() => void respond.mutate({ friendshipId: r.friendshipId, action: 'decline' })} />
                </Card>
              ))}
            </View>
          ) : null}

          {data.outgoing.length > 0 ? (
            <View style={{ gap: theme.spacing.sm }}>
              <Title3>Pending</Title3>
              {data.outgoing.map((r: FriendEntry) => (
                <Card key={r.friendshipId} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
                  <Avatar url={r.user.avatarUrl} />
                  <Body style={{ flex: 1 }}>{displayLabel(r.user)}</Body>
                  <Button label="Cancel" variant="ghost" onPress={() => void remove.mutate(r.friendshipId)} />
                </Card>
              ))}
            </View>
          ) : null}

          <View style={{ gap: theme.spacing.sm }}>
            <Title3>Friends</Title3>
            {data.friends.length === 0 ? (
              <EmptyState
                Icon={Users}
                title="No friends yet"
                description="Add someone by their @username to get started."
              />
            ) : (
              data.friends.map((f: FriendEntry) => (
                <Card key={f.friendshipId} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
                  <Avatar url={f.user.avatarUrl} />
                  <View style={{ flex: 1 }}>
                    <Body>{displayLabel(f.user)}</Body>
                    <Caption>Level {f.user.level}</Caption>
                  </View>
                  <Button label="Remove" variant="ghost" onPress={() => void remove.mutate(f.friendshipId)} />
                </Card>
              ))
            )}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
