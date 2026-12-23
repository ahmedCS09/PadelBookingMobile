import React from 'react';
import { Text } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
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
  <Text style={{ fontSize: focused ? 20 : 18, opacity: focused ? 1 : 0.6 }}>
    {TAB_ICONS[name] || '•'}
  </Text>
);

const TabNavigator = () => (
  <Tab.Navigator
    screenOptions={({ route }) => ({
      headerShown: false,
      tabBarActiveTintColor: COLORS.primary,
      tabBarInactiveTintColor: COLORS.textSecondary,
      tabBarStyle: {
        backgroundColor: COLORS.surface,
        borderTopColor: COLORS.border,
        height: 62,
        paddingBottom: 8,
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

export default TabNavigator;
