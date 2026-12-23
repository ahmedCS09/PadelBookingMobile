import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Dashboard from '../screens/Dashboard';
import CourtsScreen from '../screens/CourtsScreen';
import TournamentsScreen from '../screens/TournamentsScreen';
import ShopScreen from '../screens/ShopScreen';
import HistoryScreen from '../screens/HistoryScreen';
import { COLORS } from '../theme/colors';

const Tab = createBottomTabNavigator();

const TAB_ICONS = {
  Home: '🏠',
  Courts: '🎾',
  Tournaments: '🏆',
  Shop: '🛍️',
  History: '📅',
};

const TabIcon = ({ name, focused }) => (
  <View style={[styles.iconPill, focused && styles.iconPillActive]}>
    <Text style={[styles.icon, focused && styles.iconActive]}>
      {TAB_ICONS[name] || '•'}
    </Text>
  </View>
);

const TabNavigator = () => {
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textSecondary,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          height: 66 + insets.bottom,
          paddingBottom: 8 + insets.bottom,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
        tabBarIcon: ({ focused }) => (
          <TabIcon name={route.name} focused={focused} />
        ),
      })}
    >
      <Tab.Screen name="Home" component={Dashboard} />
      <Tab.Screen name="Courts" component={CourtsScreen} />
      <Tab.Screen name="Tournaments" component={TournamentsScreen} />
      <Tab.Screen name="Shop" component={ShopScreen} />
      <Tab.Screen name="History" component={HistoryScreen} />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  iconPill: {
    width: 48,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: COLORS.accentLight,
  },
  icon: {
    fontSize: 17,
    lineHeight: 22,
    opacity: 0.6,
  },
  iconActive: {
    opacity: 1,
  },
});

export default TabNavigator;
