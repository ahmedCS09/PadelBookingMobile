import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  ScrollView,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSelector } from 'react-redux';
import AdminCreate from '../components/AdminCreate';
import AdminOrders from '../components/AdminOrders';
import Header from '../components/Header';
import {
  getApiErrorMessage,
  getApiList,
  ordersAPI,
  paymentsAPI,
  shopAPI,
} from '../services/api';
import { payByCard, recordPayment } from '../services/cardPayment';
import { saveAndVerify } from '../services/verifiedSave';
import PaymentMethodPicker from '../components/PaymentMethodPicker';
import { COLORS } from '../theme/colors';
import { productForm } from '../utils/adminForms';
import { formatPrice } from '../utils/booking';

const ShopScreen = () => {
  const user = useSelector(state => state.auth.user);
  const isAdmin = user?.role === 'admin';
  const [showOrders, setShowOrders] = useState(false);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [addingId, setAddingId] = useState(null);
  const [buyingId, setBuyingId] = useState(null);
  const [error, setError] = useState(null);
  const [cartError, setCartError] = useState(null);
  const [cartItems, setCartItems] = useState([]);
  const [checkoutVisible, setCheckoutVisible] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const cartQuantity = cartItems.reduce(
    (total, item) => total + Math.max(1, Number(item.quantity) || 1),
    0,
  );
  const cartTotal = cartItems.reduce(
    (total, item) => total + Number(item.price) * Number(item.quantity || 1),
    0,
  );

  const getUserId = useCallback(
    () => user?.id || user?._id || user?.userId,
    [user],
  );

  const fetchCart = useCallback(async () => {
    const userId = getUserId();
    if (!userId) {
      setCartItems([]);
      setCartError(null);
      return [];
    }
    try {
      const response = await shopAPI.getCart(userId);
      const items = getApiList(
        response,
        ['cartItems', 'items', 'cart'],
        'cart',
      );
      setCartItems(items);
      setCartError(null);
      return items;
    } catch (requestError) {
      setCartError(getApiErrorMessage(requestError, 'Could not load cart.'));
      throw requestError;
    }
  }, [getUserId]);

  const retryCartLoad = async () => {
    try {
      await fetchCart();
    } catch (requestError) {
      Alert.alert(
        'Could not load cart',
        getApiErrorMessage(requestError, 'Please try again.'),
      );
    }
  };

  const fetchProducts = async () => {
    setError(null);
    try {
      const res = await shopAPI.getProducts();
      setProducts(getApiList(res, 'products', 'products'));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not load products.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  useEffect(() => {
    setCustomerName(user?.name || '');
    setCustomerEmail(user?.email || '');
    setPhone(user?.phone || '');
    fetchCart().catch(requestError => {
      setCartItems([]);
      setCartError(getApiErrorMessage(requestError, 'Could not load cart.'));
    });
  }, [user, fetchCart]);

  const handleAddToCart = async item => {
    const id = item._id || item.id;
    const userId = getUserId();
    if (!id) {
      Alert.alert('Unable to add item', 'This product is missing its ID.');
      return;
    }
    if (!userId) {
      Alert.alert(
        'Unable to add item',
        'Your account profile is missing its user ID.',
      );
      return;
    }
    setAddingId(id);
    try {
      await shopAPI.addToCart({
        userId,
        productId: id,
        productName: item.name || item.title,
        productPrice: item.price,
      });
    } catch (requestError) {
      Alert.alert(
        'Could not add item',
        getApiErrorMessage(requestError, 'Unable to add this item right now.'),
      );
      setAddingId(null);
      return;
    }
    try {
      await fetchCart();
      Alert.alert(
        'Added to cart',
        `${item.name || item.title} is in your cart.`,
      );
    } catch (requestError) {
      Alert.alert(
        'Added, but cart did not refresh',
        getApiErrorMessage(requestError, 'The cart could not be refreshed.'),
      );
    } finally {
      setAddingId(null);
    }
  };

  const handleBuyNow = async item => {
    const userId = getUserId();
    const productId = item._id || item.id;
    if (!productId) {
      Alert.alert('Unable to buy item', 'This product is missing its ID.');
      return;
    }
    if (!userId) {
      Alert.alert(
        'Unable to buy item',
        'Your account profile is missing its user ID.',
      );
      return;
    }
    setBuyingId(productId);
    const alreadyInCart = cartItems.some(cartItem => {
      const cartProductId =
        cartItem.product_id ||
        cartItem.productId?._id ||
        cartItem.productId?.id ||
        cartItem.productId ||
        cartItem.product?._id ||
        cartItem.product?.id;
      return String(cartProductId) === String(productId);
    });
    if (!alreadyInCart) {
      try {
        await shopAPI.addToCart({
          userId,
          productId,
          productName: item.name || item.title,
          productPrice: item.price,
        });
      } catch (requestError) {
        Alert.alert(
          'Unable to add product',
          getApiErrorMessage(requestError, 'Could not add this product.'),
        );
        setBuyingId(null);
        return;
      }
    }
    try {
      const items = await fetchCart();
      if (items.length === 0) {
        Alert.alert(
          'Cart is empty',
          'The product was added, but the server returned an empty cart.',
        );
        return;
      }
      setCheckoutVisible(true);
    } catch (requestError) {
      Alert.alert(
        'Product added, but cart did not refresh',
        getApiErrorMessage(requestError, 'Could not load your cart.'),
      );
    } finally {
      setBuyingId(null);
    }
  };

  const handleCheckout = async () => {
    const userId = getUserId();
    if (!userId) {
      Alert.alert(
        'Unable to checkout',
        'Your account profile is missing its user ID.',
      );
      return;
    }
    if (cartItems.length === 0) {
      Alert.alert('Cart is empty', 'Add a product before checking out.');
      return;
    }
    const payingByCard = paymentMethod === 'card';
    // The card endpoints take no delivery details, so only cash orders need them.
    if (
      !payingByCard &&
      (!customerName.trim() ||
        !customerEmail.trim() ||
        !phone.trim() ||
        !address.trim() ||
        !city.trim() ||
        !postalCode.trim())
    ) {
      Alert.alert(
        'Missing delivery details',
        'Enter your name, email, phone, street address, city, and postal code to continue.',
      );
      return;
    }
    setCheckoutLoading(true);
    try {
      const getOrderIds = async () =>
        getApiList(await ordersAPI.getMine(userId), 'orders', 'orders').map(
          order => order.id,
        );
      const previousIds = new Set(await getOrderIds());
      const wasSaved = async () =>
        (await getOrderIds()).some(id => !previousIds.has(id));
      if (payingByCard) {
        const paymentIntentId = await payByCard(
          () => paymentsAPI.createShopPaymentIntent({ userId }),
          user,
        );
        if (!paymentIntentId) {
          return;
        }
        const saved = await recordPayment(
          paymentIntentId,
          id => paymentsAPI.confirmShopOrder({ userId, paymentIntentId: id }),
          wasSaved,
        );
        if (!saved) {
          setCheckoutVisible(false);
          return;
        }
      } else {
        await saveAndVerify(
          () =>
            paymentsAPI.createCODOrder({
              userId,
              name: customerName.trim(),
              email: customerEmail.trim(),
              phone: phone.trim(),
              address: address.trim(),
              city: city.trim(),
              postalCode: postalCode.trim(),
            }),
          wasSaved,
        );
      }
      setCheckoutVisible(false);
      let cartRefreshMessage = '';
      try {
        await fetchCart();
      } catch (requestError) {
        setCartItems([]);
        cartRefreshMessage = ` The order succeeded, but the cart could not refresh: ${getApiErrorMessage(
          requestError,
          'Please refresh it.',
        )}`;
      }
      Alert.alert(
        'Order placed',
        `${
          payingByCard
            ? 'Your card payment was received and your order is placed.'
            : 'Your cash-on-delivery order has been submitted.'
        }${cartRefreshMessage}`,
      );
    } catch (requestError) {
      Alert.alert(
        'Checkout failed',
        getApiErrorMessage(requestError, 'Could not place your order.'),
      );
    } finally {
      setCheckoutLoading(false);
    }
  };

  const openCartCheckout = () => {
    if (cartError) {
      Alert.alert(
        'Cart unavailable',
        'Retry loading your cart before checking out.',
      );
      return;
    }
    if (cartItems.length === 0) {
      Alert.alert('Cart is empty', 'Add a product before checking out.');
      return;
    }
    setCheckoutVisible(true);
  };

  const changeCartQuantity = async (item, delta) => {
    const cartItemId = item._id || item.id || item.cartItemId;
    if (!cartItemId) {
      Alert.alert(
        'Could not update cart',
        'The server did not return an ID for this cart item.',
      );
      return;
    }
    const quantity = Number(item.quantity || 1) + delta;
    if (!Number.isInteger(quantity)) {
      Alert.alert('Could not update cart', 'The cart quantity is invalid.');
      return;
    }
    try {
      if (quantity <= 0) {
        await shopAPI.removeCartItem(cartItemId);
      } else {
        await shopAPI.updateCartItem(cartItemId, quantity);
      }
      await fetchCart();
    } catch (requestError) {
      Alert.alert(
        'Could not update cart',
        getApiErrorMessage(requestError, 'Please try again.'),
      );
    }
  };

  const renderItem = ({ item, index }) => {
    const id = item._id || item.id || index;
    const isAdding = addingId === id;
    const isBuying = buyingId === id;
    const outOfStock =
      item.quantity !== undefined && Number(item.quantity) <= 0;
    return (
      <View style={styles.card}>
        <View style={styles.iconBox}>
          <Text style={styles.iconEmoji}>🎾</Text>
        </View>
        <View style={styles.info}>
          <Text style={styles.title}>
            {item.name || item.title || `Padel Gear #${index + 1}`}
          </Text>
          <Text style={styles.category}>{item.category || 'Equipment'}</Text>
          {item.quantity != null ? (
            <Text style={styles.stock}>
              {Number(item.quantity) > 0
                ? `${item.quantity} in stock`
                : 'Out of stock'}
            </Text>
          ) : null}
          <Text style={styles.price}>{formatPrice(item.price)}</Text>
        </View>
        <View style={styles.productActions}>
          <TouchableOpacity
            style={[styles.buyBtn, styles.cartBtn]}
            onPress={() => handleAddToCart(item)}
            disabled={isAdding || isBuying || outOfStock}
            activeOpacity={0.85}
          >
            {isAdding ? (
              <ActivityIndicator color={COLORS.white} size="small" />
            ) : (
              <Text style={styles.buyBtnText}>Add to cart</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.buyBtn, styles.buyNowBtn]}
            onPress={() => handleBuyNow(item)}
            disabled={isAdding || isBuying || outOfStock}
            activeOpacity={0.85}
          >
            {isBuying ? (
              <ActivityIndicator color={COLORS.white} size="small" />
            ) : (
              <Text style={styles.buyBtnText}>Buy now</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const adminTabs = isAdmin ? (
    <View style={styles.adminTabs}>
      {[
        { label: 'Products', selected: !showOrders, orders: false },
        { label: 'All orders', selected: showOrders, orders: true },
      ].map(tab => (
        <TouchableOpacity
          key={tab.label}
          style={[styles.adminTab, tab.selected && styles.adminTabSelected]}
          onPress={() => setShowOrders(tab.orders)}
          accessibilityRole="tab"
          accessibilityState={{ selected: tab.selected }}
        >
          <Text
            style={[
              styles.adminTabText,
              tab.selected && styles.adminTabTextSelected,
            ]}
          >
            {tab.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  ) : null;

  if (isAdmin && showOrders) {
    return (
      <View style={styles.container}>
        <Header title="Shop" subtitle="Manage customer orders" />
        {adminTabs}
        <AdminOrders onDelivered={fetchProducts} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Header title="Shop" subtitle="Rackets, balls & padel accessories" />
      {adminTabs}
      <AdminCreate form={productForm} onCreated={fetchProducts} />
      <View style={styles.cartBar}>
        <Text style={styles.cartCount}>
          {cartQuantity} {cartQuantity === 1 ? 'item' : 'items'} in cart
        </Text>
        {cartError ? (
          <TouchableOpacity onPress={retryCartLoad}>
            <Text style={styles.cartError}>Retry</Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity
          style={styles.checkoutButton}
          onPress={openCartCheckout}
        >
          <Text style={styles.checkoutButtonText}>Checkout</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator
          color={COLORS.primary}
          size="large"
          style={{ marginTop: 40 }}
        />
      ) : error ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={fetchProducts}>
            <Text style={styles.retryText}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={products}
          keyExtractor={(item, idx) => String(item._id || item.id || idx)}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchProducts();
              }}
              tintColor={COLORS.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyText}>No products available yet.</Text>
            </View>
          }
        />
      )}

      <Modal
        visible={checkoutVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCheckoutVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <ScrollView
            contentContainerStyle={styles.modalContent}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.checkoutCard}>
              <Text style={styles.checkoutTitle}>Checkout</Text>
              <Text style={styles.checkoutSubtitle}>
                {cartQuantity} {cartQuantity === 1 ? 'item' : 'items'} · Total{' '}
                {formatPrice(cartTotal)}
              </Text>
              {cartItems.map((item, index) => {
                const cartItemId =
                  item._id || item.id || item.cartItemId || index;
                return (
                  <View key={String(cartItemId)} style={styles.cartItemRow}>
                    <View style={styles.cartItemInfo}>
                      <Text style={styles.cartItemName}>
                        {item.productName ||
                          item.product?.name ||
                          item.name ||
                          'Padel product'}
                      </Text>
                      <Text style={styles.cartItemPrice}>
                        {formatPrice(item.price)}
                      </Text>
                    </View>
                    <View style={styles.quantityControls}>
                      <TouchableOpacity
                        style={styles.quantityButton}
                        onPress={() => changeCartQuantity(item, -1)}
                        disabled={checkoutLoading}
                      >
                        <Text style={styles.quantityButtonText}>-</Text>
                      </TouchableOpacity>
                      <Text style={styles.quantityText}>
                        {item.quantity || 1}
                      </Text>
                      <TouchableOpacity
                        style={styles.quantityButton}
                        onPress={() => changeCartQuantity(item, 1)}
                        disabled={checkoutLoading}
                      >
                        <Text style={styles.quantityButtonText}>+</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
              <PaymentMethodPicker
                value={paymentMethod}
                onChange={setPaymentMethod}
                cashLabel="Cash on delivery"
                disabled={checkoutLoading}
              />
              {paymentMethod === 'cash' ? (
                <>
                  <TextInput
                    style={styles.checkoutInput}
                    placeholder="Full name"
                    placeholderTextColor={COLORS.textMuted}
                    value={customerName}
                    onChangeText={setCustomerName}
                  />
                  <TextInput
                    style={styles.checkoutInput}
                    placeholder="Email"
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    value={customerEmail}
                    onChangeText={setCustomerEmail}
                  />
                  <TextInput
                    style={styles.checkoutInput}
                    placeholder="Phone"
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType="phone-pad"
                    value={phone}
                    onChangeText={setPhone}
                  />
                  <TextInput
                    style={styles.checkoutInput}
                    placeholder="Street address"
                    placeholderTextColor={COLORS.textMuted}
                    value={address}
                    onChangeText={setAddress}
                  />
                  <View style={styles.locationRow}>
                    <TextInput
                      style={[styles.checkoutInput, styles.cityInput]}
                      placeholder="City"
                      placeholderTextColor={COLORS.textMuted}
                      value={city}
                      onChangeText={setCity}
                    />
                    <TextInput
                      style={[styles.checkoutInput, styles.postalInput]}
                      placeholder="Postal code"
                      placeholderTextColor={COLORS.textMuted}
                      value={postalCode}
                      onChangeText={setPostalCode}
                    />
                  </View>
                </>
              ) : null}
              <TouchableOpacity
                style={[
                  styles.placeOrderButton,
                  checkoutLoading && styles.disabledButton,
                ]}
                onPress={handleCheckout}
                disabled={checkoutLoading}
              >
                {checkoutLoading ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <Text style={styles.placeOrderText}>
                    {paymentMethod === 'card'
                      ? `Pay ${formatPrice(cartTotal)}`
                      : 'Place COD order'}
                  </Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.closeCheckoutButton}
                onPress={() => setCheckoutVisible(false)}
                disabled={checkoutLoading}
              >
                <Text style={styles.closeCheckoutText}>Continue shopping</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  adminTabs: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 14,
    padding: 4,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceMuted,
  },
  adminTab: {
    flex: 1,
    borderRadius: 9,
    paddingVertical: 10,
    alignItems: 'center',
  },
  adminTabSelected: {
    backgroundColor: COLORS.surface,
  },
  adminTabText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  adminTabTextSelected: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  list: {
    padding: 20,
    paddingBottom: 32,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  iconEmoji: {
    fontSize: 24,
  },
  info: {
    flex: 1,
    paddingRight: 10,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  category: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  stock: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  price: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primary,
    marginTop: 4,
  },
  cartBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  cartCount: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  cartError: {
    color: COLORS.danger,
    fontSize: 12,
    fontWeight: '700',
  },
  checkoutButton: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  checkoutButtonText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  productActions: {
    alignItems: 'stretch',
    gap: 7,
  },
  buyBtn: {
    backgroundColor: COLORS.primary,
    minWidth: 88,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  cartBtn: {
    backgroundColor: COLORS.primaryDark,
  },
  buyNowBtn: {
    backgroundColor: COLORS.primary,
  },
  buyBtnText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 12,
  },
  empty: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 15,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 12,
    padding: 8,
  },
  retryText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: COLORS.overlay,
    padding: 20,
  },
  modalContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  checkoutCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
  },
  checkoutTitle: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '800',
  },
  checkoutSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    marginTop: 4,
    marginBottom: 14,
  },
  cartItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingVertical: 10,
  },
  cartItemInfo: {
    flex: 1,
    paddingRight: 8,
  },
  cartItemName: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '600',
  },
  cartItemPrice: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  quantityControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  quantityButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quantityButtonText: {
    color: COLORS.primary,
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 20,
  },
  quantityText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
    minWidth: 16,
    textAlign: 'center',
  },
  checkoutInput: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.text,
    marginBottom: 10,
  },
  locationRow: {
    flexDirection: 'row',
    gap: 8,
  },
  cityInput: {
    flex: 1,
  },
  postalInput: {
    width: 120,
  },
  placeOrderButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  disabledButton: {
    opacity: 0.6,
  },
  placeOrderText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
  closeCheckoutButton: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  closeCheckoutText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
});

export default ShopScreen;
