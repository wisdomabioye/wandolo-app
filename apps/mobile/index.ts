// Custom entry. Order matches Tenda's working monorepo pattern.
// `expo-router/entry` must register before `./theme` so worklets/Reanimated
// globals are present when Unistyles' StyleSheet.configure runs.
import 'expo-router/entry';
import './theme';
