import { LoginAccessOptions } from "./LoginAccessOptions";
import { useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { Page } from "../../../components/Page";
import { contentColors, Button, Card, Field, Icon, useAction } from "../../../components/ui";
import { LoginBrand, loginStyles } from "../../../components/ClientLoginPresentation";
import { passwordHash } from "../../../services/passwordHash";
import { MotionSection } from "../../../design-system/MotionProvider";
import { tactile } from "../../../design-system/interaction";
export function LoginForm({
  onLogin,
  onRegister,
  onForgotPassword,
  notice,
}: {
  onLogin(email: string, hash: string, password: string): void | Promise<void>;
  onRegister?: () => void;
  // Sin esta función (p. ej. choferes, que gestiona el administrador) se muestra soporte.
  onForgotPassword?: () => void;
  notice?: ReactNode;
}) {
  const a = useAction();
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState("");
  return (
    <Page header={null} backgroundColor={contentColors.background} contentContainerStyle={loginStyles.page}>
      <LoginBrand />
      <View style={loginStyles.content}>
        <MotionSection>
        <View style={loginStyles.panels}>
        <Card style={loginStyles.form}>
          <Field
            label="Correo electrónico"
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            textContentType="emailAddress"
            value={email}
            onChangeText={setEmail}
            testID="login_email_input"
            leadingIcon="mail-outline"
            labelAccessory={<Text style={loginStyles.required}>Requerido</Text>}
            style={loginStyles.input}
          />
          <Field
            label="Contraseña"
            secureTextEntry
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
            value={password}
            onChangeText={setPassword}
            testID="login_password_input"
            leadingIcon="lock-closed-outline"
            style={loginStyles.input}
            labelAccessory={
              <Pressable
                accessibilityRole="button"
                hitSlop={10}
                style={({ pressed }) => [loginStyles.forgot, pressed && { opacity: 0.8 }]}
                testID="login_forgot_password"
                onPress={() => {
                  tactile("selection");
                  onForgotPassword
                    ? onForgotPassword()
                    : a.run(
                        () => {},
                        "Para recuperar el acceso, contacta a soporte@laundryfresh.com.",
                      );
                }}
              >
                <Text style={[loginStyles.forgotText, { color: contentColors.primary }]}>¿Olvidaste tu contraseña?</Text>
              </Pressable>
            }
          />
          {a.feedback}
          <Button
            label="Iniciar sesión"
            icon="arrow-forward"
            disabled={!email.trim() || !password}
            busy={a.busy}
            testID="login_submit_button"
            style={loginStyles.submit}
            onPress={() => {
              void a.asyncRun(async () => {
                const hash = await passwordHash(password);
                await onLogin(email, hash, password);
              });
            }}
          />
          <View style={loginStyles.divider} />
          <View style={loginStyles.trust}>
            <Icon name="shield-checkmark-outline" size={16} color={contentColors.greenText} />
            <Text style={loginStyles.trustText}>Recogida y entrega segura</Text>
          </View>
          {notice}
        </Card>
        <LoginAccessOptions onRegister={onRegister} />
        </View>
        </MotionSection>
      </View>
      <View style={loginStyles.footer}>
        <Text style={loginStyles.footerText}>CFL Laundry Clean & Fresh · Cuidado experto de tus prendas</Text>
      </View>
    </Page>
  );
}
