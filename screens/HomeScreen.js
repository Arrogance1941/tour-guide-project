import React, { useState, useEffect, useCallback } from "react";
import { View, Text, TouchableOpacity, Alert, ScrollView, Modal, BackHandler } from "react-native";
import { MaterialIcons } from '@expo/vector-icons';
import "nativewind";
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Calendar } from 'react-native-calendars';
import { useAuth } from '../context/AuthContext';
import { getTourGuides, updateTourGuide } from '../apiService';

const UNAVAILABLE_COLOR = '#E8603A';
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

export default function HomeScreen() {
  const [selectedDates, setSelectedDates] = useState({});
  const [guide, setGuide] = useState(null);
  const [calendarDate, setCalendarDate] = useState(new Date().toISOString().split('T')[0]);
  const [calendarKey, setCalendarKey] = useState(0);
  const [showYearPicker, setShowYearPicker] = useState(false);
  const navigation = useNavigation();
  const { user, setUser } = useAuth();

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 11 }, (_, i) => currentYear - 3 + i);
  const displayedYear = parseInt(calendarDate.split('-')[0]);

  // Block the Android hardware back button on the Home screen
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
      return () => subscription.remove();
    }, [])
  );

  useEffect(() => {
    const fetchGuide = async () => {
      try {
        const guides = await getTourGuides(user.userId);
        if (guides.length > 0) {
          const g = guides[0];
          setGuide(g);
          const marked = {};
          g.busy_dates.forEach(date => {
            marked[date] = { selected: true, selectedColor: UNAVAILABLE_COLOR, selectedTextColor: '#fff' };
          });
          setSelectedDates(marked);
        }
      } catch (error) {
        console.error('Error fetching guide:', error);
      }
    };
    if (user.userId) fetchGuide();
  }, [user.userId]);

  const onDayPress = (day) => {
    const newDates = { ...selectedDates };
    if (newDates[day.dateString]) {
      delete newDates[day.dateString];
    } else {
      newDates[day.dateString] = { selected: true, selectedColor: UNAVAILABLE_COLOR, selectedTextColor: '#fff' };
    }
    setSelectedDates(newDates);
  };

  const handleUpdate = async () => {
    if (!guide) return;
    try {
      const busyDatesArray = Object.keys(selectedDates);
      await updateTourGuide(guide.id, guide.name, guide.email, guide.contact, busyDatesArray, user.userId);
      Alert.alert('Saved', 'Unavailable dates updated successfully.');
    } catch (error) {
      Alert.alert('Error', 'Failed to update unavailable dates.');
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Log Out',
      'Are you sure you want to log out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log Out',
          style: 'destructive',
          onPress: () => {
            setUser({ userId: null, username: null });
            navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
          },
        },
      ]
    );
  };

  const selectYear = (year) => {
    const parts = calendarDate.split('-');
    setCalendarDate(`${year}-${parts[1]}-01`);
    setCalendarKey(k => k + 1);
    setShowYearPicker(false);
  };

  const unavailableCount = Object.keys(selectedDates).length;

  return (
    <ScrollView className="flex-1 bg-gray-50" contentContainerStyle={{ paddingBottom: 32 }}>

      {/* Header */}
      <View style={{ backgroundColor: '#fff', paddingHorizontal: 20, paddingTop: 24, paddingBottom: 16, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View>
            <Text style={{ fontSize: 12, color: '#9ca3af', fontWeight: '500', marginBottom: 2 }}>Dashboard</Text>
            <Text style={{ fontSize: 22, fontWeight: '700', color: '#111827' }}>Welcome, {user.username}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <TouchableOpacity
              onPress={() => navigation.navigate("Profile")}
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#2563eb', alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 18 }}>
                {user.username ? user.username.charAt(0).toUpperCase() : '?'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleLogout}
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#fef2f2', alignItems: 'center', justifyContent: 'center' }}
            >
              <MaterialIcons name="logout" size={20} color="#ef4444" />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Stats row */}
      <View style={{ marginHorizontal: 16, marginTop: 16, backgroundColor: '#fff', borderRadius: 16, padding: 16, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, elevation: 1 }}>
        <View className="flex-row items-center">
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: UNAVAILABLE_COLOR, marginRight: 10 }} />
          <Text style={{ color: '#6b7280', fontSize: 13 }}>
            Unavailable days marked: <Text style={{ color: '#111827', fontWeight: '700' }}>{unavailableCount}</Text>
          </Text>
        </View>
      </View>

      {/* Calendar card */}
      <View style={{ marginHorizontal: 16, marginTop: 12, backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, elevation: 1 }}>
        <View style={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4 }}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: '#374151' }}>Availability Calendar</Text>
          <Text style={{ fontSize: 12, color: '#9ca3af', marginTop: 2 }}>Tap a date to toggle unavailability</Text>
        </View>
        <Calendar
          key={calendarKey}
          current={calendarDate}
          onDayPress={onDayPress}
          onMonthChange={(month) => {
            setCalendarDate(`${month.year}-${String(month.month).padStart(2, '0')}-01`);
          }}
          markedDates={selectedDates}
          markingType="simple"
          renderHeader={(date) => {
            let monthName = '';
            let year = '';
            try {
              monthName = MONTHS[date.getMonth()];
              year = date.getFullYear();
            } catch (e) {
              const d = new Date(date);
              monthName = MONTHS[d.getMonth()];
              year = d.getFullYear();
            }
            return (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 4 }}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: '#111827' }}>{monthName}</Text>
                <TouchableOpacity
                  onPress={() => setShowYearPicker(true)}
                  style={{ marginLeft: 8, flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff5f2', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}
                >
                  <Text style={{ fontSize: 15, fontWeight: '700', color: UNAVAILABLE_COLOR }}>{year}</Text>
                  <Text style={{ fontSize: 10, color: UNAVAILABLE_COLOR, marginLeft: 3 }}>▾</Text>
                </TouchableOpacity>
              </View>
            );
          }}
          theme={{
            backgroundColor: '#ffffff',
            calendarBackground: '#ffffff',
            textSectionTitleColor: '#9ca3af',
            selectedDayBackgroundColor: UNAVAILABLE_COLOR,
            selectedDayTextColor: '#ffffff',
            todayTextColor: '#2563eb',
            todayBackgroundColor: '#eff6ff',
            dayTextColor: '#1f2937',
            textDisabledColor: '#d1d5db',
            dotColor: UNAVAILABLE_COLOR,
            selectedDotColor: '#ffffff',
            arrowColor: UNAVAILABLE_COLOR,
            monthTextColor: '#111827',
            textDayFontWeight: '400',
            textMonthFontWeight: '700',
            textDayHeaderFontWeight: '600',
            textDayFontSize: 14,
            textMonthFontSize: 16,
            textDayHeaderFontSize: 12,
          }}
        />
      </View>

      {/* Legend */}
      <View style={{ marginHorizontal: 16, marginTop: 10, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: UNAVAILABLE_COLOR, marginRight: 6 }} />
        <Text style={{ fontSize: 12, color: '#9ca3af', marginRight: 16 }}>Unavailable</Text>
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#2563eb', marginRight: 6 }} />
        <Text style={{ fontSize: 12, color: '#9ca3af' }}>Today</Text>
      </View>

      {/* Save button */}
      <TouchableOpacity
        onPress={handleUpdate}
        style={{ marginHorizontal: 16, marginTop: 20, backgroundColor: '#2563eb', borderRadius: 14, paddingVertical: 16, alignItems: 'center', shadowColor: '#2563eb', shadowOpacity: 0.3, shadowRadius: 8, elevation: 3 }}
      >
        <Text style={{ color: '#fff', fontWeight: '600', fontSize: 16 }}>Save Unavailable Dates</Text>
      </TouchableOpacity>

      {/* Year Picker Modal */}
      <Modal
        transparent
        visible={showYearPicker}
        animationType="fade"
        onRequestClose={() => setShowYearPicker(false)}
      >
        <TouchableOpacity
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center' }}
          activeOpacity={1}
          onPress={() => setShowYearPicker(false)}
        >
          <View style={{ backgroundColor: '#fff', borderRadius: 20, padding: 20, width: 220 }}>
            <Text style={{ fontWeight: '700', fontSize: 16, color: '#111827', marginBottom: 12, textAlign: 'center' }}>Select Year</Text>
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 260 }}>
              {years.map(year => (
                <TouchableOpacity
                  key={year}
                  onPress={() => selectYear(year)}
                  style={{ paddingVertical: 12, alignItems: 'center', borderRadius: 10, backgroundColor: year === displayedYear ? '#fff5f2' : 'transparent', marginVertical: 2 }}
                >
                  <Text style={{ fontSize: 16, color: year === displayedYear ? UNAVAILABLE_COLOR : '#374151', fontWeight: year === displayedYear ? '700' : '400' }}>
                    {year}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

    </ScrollView>
  );
}
