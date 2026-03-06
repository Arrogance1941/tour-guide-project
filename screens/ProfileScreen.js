import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Image, Alert, Modal, ActivityIndicator } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import "nativewind";
import { useAuth } from '../context/AuthContext';
import { getTourGuides, updateTourGuide, uploadProfilePicture } from '../apiService';
import { API_BASE_URL } from '../config';

const GUIDE_CATEGORIES = [
  'Chauffeur Guide',
  'National Guide',
  'Site Guide',
  'Specialized Guide',
  'Adventure Guide',
  'Heritage Guide',
  'Wildlife Guide',
  'Cultural Guide',
];

const GUIDE_LANGUAGES = [
  'English', 'French', 'Japanese', 'Mandarin', 'German',
  'Spanish', 'Italian', 'Korean', 'Arabic', 'Hindi',
  'Portuguese', 'Russian', 'Dutch', 'Sinhala', 'Tamil',
];

export default function ProfileScreen({ navigation }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [contact, setContact] = useState('');
  const [category, setCategory] = useState('');
  const [selectedLanguages, setSelectedLanguages] = useState([]);
  const [profilePicture, setProfilePicture] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [guide, setGuide] = useState(null);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [showLanguagePicker, setShowLanguagePicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    const fetchGuide = async () => {
      try {
        const guides = await getTourGuides(user.userId);
        if (guides.length > 0) {
          const g = guides[0];
          setGuide(g);
          setName(g.name);
          setEmail(g.email);
          setContact(g.contact);
          setCategory(g.category || '');
          setSelectedLanguages(
            g.languages ? g.languages.split(',').map(l => l.trim()).filter(Boolean) : []
          );
          if (g.profile_picture) {
            setProfilePicture(`${API_BASE_URL}/uploads/${g.profile_picture}?t=${Date.now()}`);
          }
          if (!g.name) setIsEditing(true);
        }
      } catch (error) {
        console.error('Error fetching profile:', error);
      }
    };
    if (user.userId) fetchGuide();
  }, [user.userId]);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled && guide) {
      const uri = result.assets[0].uri;
      setProfilePicture(uri); // show local image immediately
      try {
        await uploadProfilePicture(guide.id, uri);
        // Switch to server URL with cache-bust so the new image loads on next session
        setProfilePicture(`${API_BASE_URL}/uploads/profile_${guide.id}.jpg?t=${Date.now()}`);
      } catch (error) {
        Alert.alert('Upload Failed', error?.response?.data?.message || error?.message || 'Could not upload profile picture. Check your connection.');
      }
    }
  };

  const toggleLanguage = (lang) => {
    setSelectedLanguages(prev =>
      prev.includes(lang) ? prev.filter(l => l !== lang) : [...prev, lang]
    );
  };

  const cancelEdit = () => {
    if (guide) {
      setName(guide.name);
      setEmail(guide.email);
      setContact(guide.contact);
      setCategory(guide.category || '');
      setSelectedLanguages(
        guide.languages ? guide.languages.split(',').map(l => l.trim()).filter(Boolean) : []
      );
    }
    setIsEditing(false);
  };

  const saveProfile = async () => {
    if (!guide) return;
    setSaving(true);
    try {
      await updateTourGuide(guide.id, name, email, contact, guide.busy_dates, user.userId, category, selectedLanguages);
      setGuide({ ...guide, name, email, contact, category, languages: selectedLanguages.join(',') });
      setIsEditing(false);
      Alert.alert('Saved', 'Profile updated successfully.');
    } catch (error) {
      console.error('Save profile error:', error?.message, error?.response?.data);
      Alert.alert('Error', error?.response?.data?.message || error?.message || 'Failed to update profile. Check your connection.');
    } finally {
      setSaving(false);
    }
  };

  const initials = name
    ? name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : user.username ? user.username.charAt(0).toUpperCase() : '?';

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f9fafb' }} contentContainerStyle={{ paddingBottom: 40 }}>

      {/* Header banner with avatar */}
      <View style={{ backgroundColor: '#2563eb', paddingTop: 28, paddingBottom: 52, alignItems: 'center' }}>

        {/* Edit / Save / Cancel at top-right of banner */}
        <View style={{ position: 'absolute', top: 16, right: 16, flexDirection: 'row', gap: 8 }}>
          {!isEditing ? (
            <TouchableOpacity
              onPress={() => setIsEditing(true)}
              style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 }}
            >
              <MaterialIcons name="edit" size={14} color="#fff" />
              <Text style={{ color: '#fff', fontSize: 13, fontWeight: '600', marginLeft: 4 }}>Edit</Text>
            </TouchableOpacity>
          ) : (
            <>
              <TouchableOpacity
                onPress={cancelEdit}
                style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)' }}
              >
                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '600' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={saveProfile}
                disabled={saving}
                style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: saving ? 'rgba(255,255,255,0.3)' : '#fff', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 }}
              >
                {saving
                  ? <ActivityIndicator size={13} color="#2563eb" />
                  : <MaterialIcons name="check" size={14} color="#2563eb" />
                }
                <Text style={{ color: '#2563eb', fontSize: 13, fontWeight: '600', marginLeft: 4 }}>{saving ? 'Saving...' : 'Save'}</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        <View style={{ position: 'relative' }}>
          {profilePicture ? (
            <Image
              source={{ uri: profilePicture }}
              style={{ width: 96, height: 96, borderRadius: 48, borderWidth: 3, borderColor: '#fff' }}
            />
          ) : (
            <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: '#1d4ed8', borderWidth: 3, borderColor: 'rgba(255,255,255,0.3)', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#fff', fontSize: 34, fontWeight: '700' }}>{initials}</Text>
            </View>
          )}
          {isEditing && (
            <TouchableOpacity
              onPress={pickImage}
              style={{ position: 'absolute', bottom: 0, right: 0, backgroundColor: '#fff', borderRadius: 14, padding: 5, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 4, elevation: 3 }}
            >
              <MaterialIcons name="camera-alt" size={17} color="#2563eb" />
            </TouchableOpacity>
          )}
        </View>
        <Text style={{ color: '#fff', fontSize: 20, fontWeight: '700', marginTop: 12 }}>
          {name || user.username}
        </Text>
        <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 13, marginTop: 3 }}>
          {category || 'Tour Guide'}
        </Text>
      </View>

      {/* Form card — pulled up over the banner */}
      <View style={{ marginHorizontal: 16, marginTop: -28, backgroundColor: '#fff', borderRadius: 20, padding: 20, shadowColor: '#000', shadowOpacity: 0.07, shadowRadius: 10, elevation: 4 }}>

        <Text style={{ fontSize: 11, fontWeight: '700', color: '#9ca3af', letterSpacing: 1, marginBottom: 14 }}>PERSONAL INFORMATION</Text>

        <ProfileField
          icon="person"
          label="Display Name"
          value={name}
          onChangeText={setName}
          editable={isEditing}
          placeholder="Your preferred name"
        />
        <ProfileField
          icon="email"
          label="Email"
          value={email}
          onChangeText={setEmail}
          editable={isEditing}
          keyboardType="email-address"
          placeholder="email@example.com"
        />
        <ProfileField
          icon="phone"
          label="Mobile Number"
          value={contact}
          onChangeText={setContact}
          editable={isEditing}
          keyboardType="phone-pad"
          placeholder="+1 234 567 8900"
          last
        />

        <View style={{ height: 1, backgroundColor: '#f3f4f6', marginVertical: 20 }} />

        {/* Section: Guide Details */}
        <Text style={{ fontSize: 11, fontWeight: '700', color: '#9ca3af', letterSpacing: 1, marginBottom: 14 }}>GUIDE DETAILS</Text>

        {/* Category */}
        <View style={{ marginBottom: 16 }}>
          <Text style={{ fontSize: 11, color: '#9ca3af', marginBottom: 5, marginLeft: 2 }}>Category</Text>
          <TouchableOpacity
            onPress={() => isEditing && setShowCategoryPicker(true)}
            style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: isEditing ? '#e5e7eb' : 'transparent', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 13, backgroundColor: isEditing ? '#f9fafb' : '#fff' }}
          >
            <MaterialIcons name="label" size={18} color="#9ca3af" style={{ marginRight: 10 }} />
            <Text style={{ flex: 1, fontSize: 15, color: category ? '#111827' : '#9ca3af' }}>
              {category || 'Select a category'}
            </Text>
            {isEditing && <MaterialIcons name="chevron-right" size={20} color="#9ca3af" />}
          </TouchableOpacity>
        </View>

        {/* Languages */}
        <View>
          <Text style={{ fontSize: 11, color: '#9ca3af', marginBottom: 8, marginLeft: 2 }}>Languages</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {selectedLanguages.length > 0 ? selectedLanguages.map(lang => (
              <View
                key={lang}
                style={{ backgroundColor: '#eff6ff', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5, flexDirection: 'row', alignItems: 'center' }}
              >
                <Text style={{ color: '#2563eb', fontSize: 13, fontWeight: '500' }}>{lang}</Text>
                {isEditing && (
                  <TouchableOpacity onPress={() => toggleLanguage(lang)} style={{ marginLeft: 5 }}>
                    <MaterialIcons name="close" size={13} color="#2563eb" />
                  </TouchableOpacity>
                )}
              </View>
            )) : (
              <Text style={{ color: '#9ca3af', fontSize: 14 }}>No languages added yet</Text>
            )}
            {isEditing && (
              <TouchableOpacity
                onPress={() => setShowLanguagePicker(true)}
                style={{ backgroundColor: '#f3f4f6', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#e5e7eb' }}
              >
                <MaterialIcons name="add" size={14} color="#6b7280" />
                <Text style={{ color: '#6b7280', fontSize: 13, marginLeft: 3 }}>Add</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>


      {/* Category Picker Modal — slides up from bottom */}
      <Modal
        transparent
        visible={showCategoryPicker}
        animationType="slide"
        onRequestClose={() => setShowCategoryPicker(false)}
      >
        <TouchableOpacity
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}
          activeOpacity={1}
          onPress={() => setShowCategoryPicker(false)}
        >
          <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: '#111827', marginBottom: 4 }}>Guide Category</Text>
            <Text style={{ fontSize: 12, color: '#9ca3af', marginBottom: 16 }}>Select the type that best describes your role</Text>
            {GUIDE_CATEGORIES.map(cat => (
              <TouchableOpacity
                key={cat}
                onPress={() => { setCategory(cat); setShowCategoryPicker(false); }}
                style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' }}
              >
                <Text style={{ flex: 1, fontSize: 15, color: category === cat ? '#2563eb' : '#374151', fontWeight: category === cat ? '600' : '400' }}>
                  {cat}
                </Text>
                {category === cat && <MaterialIcons name="check" size={20} color="#2563eb" />}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Language Picker Modal — slides up from bottom */}
      <Modal
        transparent
        visible={showLanguagePicker}
        animationType="slide"
        onRequestClose={() => setShowLanguagePicker(false)}
      >
        <TouchableOpacity
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}
          activeOpacity={1}
          onPress={() => setShowLanguagePicker(false)}
        >
          <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 20 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: '#111827', marginBottom: 4 }}>Languages</Text>
            <Text style={{ fontSize: 12, color: '#9ca3af', marginBottom: 16 }}>Select all languages you guide in</Text>
            <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
              {GUIDE_LANGUAGES.map(lang => {
                const selected = selectedLanguages.includes(lang);
                return (
                  <TouchableOpacity
                    key={lang}
                    onPress={() => toggleLanguage(lang)}
                    style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' }}
                  >
                    <Text style={{ flex: 1, fontSize: 15, color: selected ? '#2563eb' : '#374151', fontWeight: selected ? '600' : '400' }}>
                      {lang}
                    </Text>
                    {selected && <MaterialIcons name="check" size={20} color="#2563eb" />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <TouchableOpacity
              onPress={() => setShowLanguagePicker(false)}
              style={{ marginTop: 16, backgroundColor: '#2563eb', borderRadius: 12, paddingVertical: 14, alignItems: 'center' }}
            >
              <Text style={{ color: '#fff', fontWeight: '600', fontSize: 15 }}>Done</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

    </ScrollView>
  );
}

function ProfileField({ icon, label, value, onChangeText, editable, keyboardType, placeholder, last }) {
  return (
    <View style={{ marginBottom: last ? 0 : 16 }}>
      <Text style={{ fontSize: 11, color: '#9ca3af', marginBottom: 5, marginLeft: 2 }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: editable ? '#e5e7eb' : 'transparent', borderRadius: 10, paddingHorizontal: 12, backgroundColor: editable ? '#f9fafb' : '#fff' }}>
        <MaterialIcons name={icon} size={18} color="#9ca3af" style={{ marginRight: 10 }} />
        <TextInput
          style={{ flex: 1, fontSize: 15, color: '#111827', paddingVertical: 12 }}
          value={value}
          onChangeText={onChangeText}
          editable={editable}
          keyboardType={keyboardType || 'default'}
          placeholder={placeholder}
          placeholderTextColor="#9ca3af"
        />
      </View>
    </View>
  );
}
