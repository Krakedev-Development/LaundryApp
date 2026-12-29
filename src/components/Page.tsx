import React, { useEffect, useRef } from "react";
import {
  BackHandler,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  type ScrollViewInstance,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  useFocusEffect,
  useNavigationState,
  useRoute,
} from "@react-navigation/native";
import { useApp } from "../store/AppProvider";
import { currentCustomer, findCustomer } from "../domain/repository";
import { titles, type Routes } from "../navigation/routes";
import { Button, colors, Icon, ui } from "./ui";
import { NavigationBar } from "./NavigationBar";
import {
  clientTabs,
  primaryTabTarget,
  type Tab,
} from "../navigation/primaryTabs";
import { useLaundryNavigation } from "../navigation/useLaundryNavigation";
import { fonts, theme } from "../design-system/tokens";
import { contentTheme } from "../design-system/classic";
import { friendlyError, tactile } from "../design-system/interaction";

const fullScreen = [
  "ClientSchedule",
  "ClientNewOrderWizard",
  "ClientTracking",
  "Chat",
];

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Image
      source={
        light
          ? require("../../assets/logo-laundry-white.png")
          : require("../../assets/logo-laundry-name.png")
      }
      accessibilityLabel="Laundry Clean & Fresh"
      resizeMode="contain"
      style={{
        width: light ? 116 : theme.layout.logoWidth,
        height: light ? 30 : theme.layout.logoHeight,
      }}
    />
  );
}

export function Page({
  children,
  scroll = true,
  footer,
  scrollResetKey,
  onBack,
  backgroundColor,
  contentContainerStyle,
  header,
  headerTitle,
  headerOverline,
  headerRight,
  headerBottom,
  showBackOnPrimary = false,
}: {
  children: React.ReactNode;
  header?: React.ReactNode;
  headerTitle?: string;
  headerOverline?: string;
  headerRight?: React.ReactNode;
  headerBottom?: React.ReactNode;
  showBackOnPrimary?: boolean;
  scroll?: boolean;
  footer?: React.ReactNode;
  scrollResetKey?: string | number;
  onBack?(): void;
  backgroundColor?: string;
  contentContainerStyle?: StyleProp<ViewStyle>;
}) {
  const { state, error, retry } = useApp();
  const navigation = useLaundryNavigation(),
    route = useRoute();
  const name = route.name as keyof Routes;
  const scrollRef = useRef<ScrollViewInstance>(null);

  const tabs = clientTabs,
    primary = primaryTabTarget(name);
  const activeTab = useNavigationState((s) => {
    if (s.type === "tab") return s.routes[s.index].name;
    const nested = s.routes.find((r) => r.name === "ClientTabs")?.state;
    return nested?.routes[nested.index ?? 0]?.name ?? "ClientHome";
  });
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [scrollResetKey]);
  useFocusEffect(
    React.useCallback(() => {
      if (!onBack) return;
      const listener = BackHandler.addEventListener("hardwareBackPress", () => {
        onBack();
        return true;
      });
      return () => listener.remove();
    }, [onBack]),
  );
  const authenticated =
    !!state.session && currentCustomer(state).kycStatus === "APPROVED";
  const navigate = (target: Tab["route"] | "ClientNotifications") =>
    navigation.navigate(target);
  const back = () =>
    onBack
      ? onBack()
      : navigation.canGoBack()
        ? navigation.goBack()
        : navigate("ClientHome");
  const showTabs = authenticated && !primary && !fullScreen.includes(name);
  const hasUnread = state.notifications.some(
    (n) => n.customerId === findCustomer(state)?.id && !n.isRead,
  );
  const showDefaultHeader = header === undefined && name !== "Login";
  const canGoBack =
    showBackOnPrimary || (!primary && (!!onBack || navigation.canGoBack()));
  const displayTitle = headerTitle ?? titles[name];

  const pageBg = backgroundColor ?? contentTheme.colors.background;
  const topSafeBg = showDefaultHeader ? colors.dark : pageBg;

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: topSafeBg }}
      edges={["top"]}
    >
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: pageBg }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {header}
        {showDefaultHeader && (
          <View style={pageStyles.navyHeader}>
            <View style={pageStyles.headerInner}>
              <View style={pageStyles.headerTopRow}>
                <View style={pageStyles.headerLeft}>
                  {canGoBack ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Atrás"
                      onPress={() => {
                        tactile("selection");
                        back();
                      }}
                      style={({ pressed }) => [
                        pageStyles.circleBtn,
                        pressed && { opacity: 0.78, transform: [{ scale: 0.96 }] },
                      ]}
                    >
                      <Icon name="arrow-back" size={20} color="#FFFFFF" />
                    </Pressable>
                  ) : null}

                  {primary && !headerTitle ? (
                    <Logo light />
                  ) : !authenticated ? (
                    <Logo light />
                  ) : (
                    <View style={pageStyles.titleWrap}>
                      {headerOverline ? (
                        <Text
                          numberOfLines={1}
                          style={pageStyles.overline}
                        >
                          {headerOverline}
                        </Text>
                      ) : null}
                      <Text
                        accessibilityRole="header"
                        numberOfLines={2}
                        style={pageStyles.headerTitle}
                      >
                        {displayTitle}
                      </Text>
                    </View>
                  )}
                </View>

                <View style={pageStyles.headerRightWrap}>
                  {headerRight !== undefined ? (
                    headerRight
                  ) : authenticated ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Ver notificaciones"
                      onPress={() => {
                        tactile("selection");
                        navigate("ClientNotifications");
                      }}
                      style={({ pressed }) => [
                        pageStyles.circleBtn,
                        pressed && { opacity: 0.78, transform: [{ scale: 0.96 }] },
                      ]}
                    >
                      <Icon
                        name="notifications-outline"
                        size={20}
                        color="#FFFFFF"
                      />
                      {hasUnread && <View style={pageStyles.notifDot} />}
                    </Pressable>
                  ) : null}
                </View>
              </View>

              {headerBottom ? (
                <View style={pageStyles.headerBottom}>{headerBottom}</View>
              ) : null}
            </View>
          </View>
        )}

        {error && (
          <View style={{ padding: 12 }}>
            <Text accessibilityRole="alert" style={ui.error}>
              {friendlyError(error)}
            </Text>
            <Button label="Reintentar guardado" secondary onPress={retry} />
          </View>
        )}

        {scroll ? (
          <ScrollView
            ref={scrollRef}
            style={{ flex: 1, backgroundColor: pageBg }}
            contentContainerStyle={[
              {
                padding: contentTheme.spacing.screen,
                backgroundColor: pageBg,
                gap: 16,
                paddingBottom: 32,
                width: "100%",
                maxWidth: theme.layout.maxWidth,
                alignSelf: "center",
              },
              contentContainerStyle,
            ]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {children}
          </ScrollView>
        ) : (
          <View
            style={[
              {
                flex: 1,
                padding: contentTheme.spacing.screen,
                backgroundColor: pageBg,
                gap: 16,
                width: "100%",
                maxWidth: theme.layout.maxWidth,
                alignSelf: "center",
              },
              contentContainerStyle,
            ]}
          >
            {children}
          </View>
        )}

        {footer && (
          <SafeAreaView
            edges={showTabs ? [] : ["bottom"]}
            style={pageStyles.footerWrap}
          >
            <View style={pageStyles.footerInner}>{footer}</View>
          </SafeAreaView>
        )}

        {showTabs && (
          <SafeAreaView
            edges={["bottom"]}
            style={{ backgroundColor: colors.surface }}
          >
            <NavigationBar
              tabs={tabs}
              activeRoute={activeTab}
              onSelect={navigate}
            />
          </SafeAreaView>
        )}

        {!primary && !showTabs && !footer && (
          <SafeAreaView
            edges={["bottom"]}
            style={{ backgroundColor: pageBg }}
          />
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const pageStyles = StyleSheet.create({
  navyHeader: {
    backgroundColor: "#0A1F44",
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 18,
    zIndex: 2,
  },
  headerInner: {
    width: "100%",
    maxWidth: theme.layout.maxWidth,
    alignSelf: "center",
    gap: 14,
  },
  headerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 42,
  },
  headerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minWidth: 0,
  },
  headerRightWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#132D5E",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  notifDot: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: "#8FCF6A",
    borderWidth: 1.5,
    borderColor: "#132D5E",
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  overline: {
    fontFamily: fonts.mono,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "600",
    color: "#B9DEFF",
    letterSpacing: 0.4,
    fontVariant: ["tabular-nums"],
  },
  headerTitle: {
    fontFamily: fonts.display,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: -0.2,
  },
  headerBottom: {
    gap: 12,
  },
  footerWrap: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footerInner: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    width: "100%",
    maxWidth: theme.layout.maxWidth,
    alignSelf: "center",
    gap: 8,
  },
});
