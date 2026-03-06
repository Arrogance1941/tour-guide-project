import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Image, Alert } from 'react-native';
import 'nativewind';
import { signup } from '../apiService';

export default function SignupScreen({ navigation }) {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleSignup = async () => {
    if (!username || !email || !password) {
      Alert.alert('Error', 'Please fill in all fields.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match.');
      return;
    }
    try {
      await signup(username, email, password);
      Alert.alert('Success', 'Account created! Please log in.');
      navigation.navigate('Login');
    } catch (error) {
      Alert.alert('Signup Failed', 'Could not create account. Please try again.');
    }
  };

  return (
    <View className="items-center justify-center flex-1 bg-gray-100">
      <Image
        source={require('../assets/company-logo.png')}
        style={{ width: 205, height: 46 }}
        resizeMode="contain"
        className="mb-8"
      />
      <Text className="mb-4 text-3xl font-bold text-gray-800">GuideAve</Text>

      <TextInput
        className="w-4/5 h-12 px-4 mb-4 bg-white border border-gray-300 rounded-lg"
        placeholder="Username"
        placeholderTextColor="#888"
        value={username}
        onChangeText={setUsername}
      />

      <TextInput
        className="w-4/5 h-12 px-4 mb-4 bg-white border border-gray-300 rounded-lg"
        placeholder="Email"
        placeholderTextColor="#888"
        value={email}
        onChangeText={setEmail}
      />

      <TextInput
        className="w-4/5 h-12 px-4 mb-4 bg-white border border-gray-300 rounded-lg"
        placeholder="Password"
        placeholderTextColor="#888"
        secureTextEntry={true}
        value={password}
        onChangeText={setPassword}
      />

      <TextInput
        className="w-4/5 h-12 px-4 mb-4 bg-white border border-gray-300 rounded-lg"
        placeholder="Confirm Password"
        placeholderTextColor="#888"
        secureTextEntry={true}
        value={confirmPassword}
        onChangeText={setConfirmPassword}
      />

      <TouchableOpacity
        className="items-center justify-center w-4/5 h-12 mb-4 bg-blue-500 rounded-lg"
        onPress={handleSignup}
      >
        <Text className="text-lg font-semibold text-white">Signup</Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => navigation.navigate('Login')}>
        <Text className="font-semibold text-blue-500">Already have an account? Login</Text>
      </TouchableOpacity>
    </View>
  );
}
