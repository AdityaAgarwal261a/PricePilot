import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ErrorState } from '../../components/common/ErrorState';
import { useAuth } from '../../context/AuthContext';
import { ApiClientError } from '../../services/apiClient';

export default function SignupScreen() {
  const router = useRouter();
  const { signup } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  async function handleSignup() {
    setError(null);
    if (name.trim().length < 2) {
      setError({ message: 'Name must be at least 2 characters.' });
      return;
    }
    if (!email.trim() || password.length < 6) {
      setError({ message: 'Enter a valid email and a password of at least 6 characters.' });
      return;
    }

    setSubmitting(true);
    try {
      await signup({ name: name.trim(), email: email.trim(), password });
      router.replace('/(tabs)/home');
    } catch (err) {
      setError({
        message: err instanceof Error ? err.message : 'Unable to create account.',
        attemptedUrl: err instanceof ApiClientError ? err.attemptedUrl : undefined,
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950">
      <ScrollView contentContainerClassName="flex-grow justify-center p-5">
        <View className="mb-7 items-center">
          <View className="h-16 w-16 items-center justify-center rounded-2xl bg-blue-600">
            <Ionicons name="person-add" size={28} color="#FFFFFF" />
          </View>
          <Text className="mt-3 text-2xl font-extrabold text-slate-900 dark:text-white">
            Create Account
          </Text>
          <Text className="mt-1 text-center text-xs text-slate-500 dark:text-slate-400">
            Stored in your local MySQL database • Zero external auth APIs
          </Text>
        </View>

        <View className="gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          {error ? (
            <ErrorState
              title="Sign up failed"
              message={error.message}
              attemptedUrl={error.attemptedUrl}
            />
          ) : null}

          <View>
            <Text className="mb-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
              Full Name
            </Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Aarav Sharma"
              placeholderTextColor="#94A3B8"
              className="rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </View>

          <View>
            <Text className="mb-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
              Email
            </Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor="#94A3B8"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </View>

          <View>
            <Text className="mb-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
              Password (min 6 characters)
            </Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              placeholderTextColor="#94A3B8"
              secureTextEntry
              className="rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </View>

          <Pressable
            onPress={() => void handleSignup()}
            disabled={submitting}
            className="items-center rounded-xl bg-blue-600 py-3.5 active:opacity-85 disabled:opacity-60"
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text className="text-sm font-bold text-white">Sign Up</Text>
            )}
          </Pressable>
        </View>

        <View className="mt-5 flex-row items-center justify-center gap-1.5">
          <Text className="text-xs text-slate-500 dark:text-slate-400">
            Already have an account?
          </Text>
          <Pressable onPress={() => router.back()}>
            <Text className="text-xs font-bold text-blue-600 dark:text-blue-400">Log In</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => router.replace('/(tabs)/profile')}
          className="mt-4 items-center py-2"
        >
          <Text className="text-xs font-medium text-slate-500 underline dark:text-slate-400">
            Configure Backend Server URL
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
