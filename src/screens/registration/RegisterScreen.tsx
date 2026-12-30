import { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Page } from "../../components/Page";
import { Button, contentColors, Icon, useAction } from "../../components/ui";
import { contentTheme as theme } from "../../design-system/classic";
import { useApp } from "../../store/AppProvider";
import { passwordHash } from "../../services/passwordHash";
import { authService } from "../../services/auth/authService";
import { syncFullCatalog } from "../../services/catalog/catalogService";
import { useLaundryNavigation } from "../../navigation/useLaundryNavigation";
import { findCustomer } from "../../domain/repository";
import { MotionSection, useReducedMotion } from "../../design-system/MotionProvider";
import { logoutWithBubbles } from "../../design-system/motion/sessionActions";

export function RegisterScreen() {
  const { state, execute } = useApp();
  const a = useAction();
  const navigation = useLaundryNavigation();
  const reduced = useReducedMotion();
  const customer = findCustomer(state);
  const isAlreadyRegistered = !!state.session && !!customer;

  const initialFirst = customer?.name ? customer.name.split(" ")[0] : "";
  const initialLast = customer?.name ? customer.name.split(" ").slice(1).join(" ") : "";

  const [firstName, setFirstName] = useState(initialFirst);
  const [lastName, setLastName] = useState(initialLast);
  const [email, setEmail] = useState(customer?.email ?? "");
  const [phone, setPhone] = useState(customer?.phone ?? "");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(isAlreadyRegistered);
  const [focusedField, setFocusedField] = useState<string>();

  // Registro de interacción y submit para mostrar validaciones claras
  const [submitted, setSubmitted] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const markTouched = (field: string) => {
    setFocusedField(undefined);
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  };

  const handleBack = () => {
    if (isAlreadyRegistered) {
      logoutWithBubbles(() => execute((r) => r.logout()), reduced);
    } else if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate("Login");
    }
  };

  const cleanEmail = email.trim().toLowerCase();
  const rawPhone = phone.replace(/\D/g, "");

  // Validación de nombre y apellido (2 a 50 caracteres)
  const isFirstNameValid =
    firstName.trim().length >= 2 && firstName.trim().length <= 50;
  const isLastNameValid =
    lastName.trim().length >= 2 && lastName.trim().length <= 50;

  // Validación de correo estándar estricto (máx 50 caracteres)
  const isEmailValid =
    cleanEmail.length > 0 &&
    cleanEmail.length <= 50 &&
    /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(cleanEmail);

  // Validación de teléfono: exactamente 10 dígitos iniciando en 0 (Ecuador: 09XXXXXXXX)
  const isPhoneValid = /^0\d{9}$/.test(rawPhone);

  // Validaciones de contraseña (entre 8 y 12 caracteres, mayúscula y número)
  const hasMinChars = password.length >= 8;
  const hasMaxChars = password.length <= 12;
  const hasLengthRange = hasMinChars && hasMaxChars;
  const hasUppercase = /[A-Z]/.test(password);
  const hasNumber = /\d/.test(password);
  const isPasswordValid =
    (hasLengthRange && hasUppercase && hasNumber) ||
    (isAlreadyRegistered && password.length === 0);

  const isConfirmationMatch =
    (confirmation.length > 0 && confirmation === password) ||
    (isAlreadyRegistered && confirmation.length === 0);

  const isFormValid =
    isFirstNameValid &&
    isLastNameValid &&
    isEmailValid &&
    isPhoneValid &&
    isPasswordValid &&
    isConfirmationMatch &&
    acceptedTerms;

  // Mensajes de error específicos por campo
  const getFirstNameError = (): string | null => {
    if (!submitted && !touched.firstName) return null;
    if (firstName.trim().length === 0) return "Ingresa tu nombre.";
    if (firstName.trim().length < 2)
      return "El nombre debe tener al menos 2 caracteres.";
    if (firstName.trim().length > 50) return "Máximo 50 caracteres permitidos.";
    return null;
  };

  const getLastNameError = (): string | null => {
    if (!submitted && !touched.lastName) return null;
    if (lastName.trim().length === 0) return "Ingresa tu apellido.";
    if (lastName.trim().length < 2)
      return "El apellido debe tener al menos 2 caracteres.";
    if (lastName.trim().length > 50) return "Máximo 50 caracteres permitidos.";
    return null;
  };

  const getEmailError = (): string | null => {
    if (!submitted && !touched.email) return null;
    if (cleanEmail.length === 0) return "Ingresa tu correo electrónico.";
    if (!isEmailValid)
      return "Ingresa un correo electrónico válido (ej. usuario@gmail.com).";
    if (cleanEmail.length > 50) return "Máximo 50 caracteres permitidos.";
    return null;
  };

  const getPhoneError = (): string | null => {
    if (!submitted && !touched.phone) return null;
    if (rawPhone.length === 0) return "Ingresa tu número de teléfono móvil.";
    if (!rawPhone.startsWith("0"))
      return "El teléfono debe iniciar con 0 (ej. 0991234567).";
    if (rawPhone.length < 10)
      return `Debe tener 10 dígitos (llevas ${rawPhone.length} de 10).`;
    if (rawPhone.length > 10) return "Máximo 10 dígitos permitidos.";
    return null;
  };

  const getPasswordError = (): string | null => {
    if (!submitted && !touched.password) return null;
    if (isAlreadyRegistered && password.length === 0) return null;
    if (password.length === 0) return "Ingresa tu contraseña.";
    if (!hasLengthRange) return "La contraseña debe tener entre 8 y 12 caracteres.";
    if (!hasUppercase) return "Debe incluir al menos una letra mayúscula.";
    if (!hasNumber) return "Debe incluir al menos un número.";
    return null;
  };

  const getConfirmationError = (): string | null => {
    if (!submitted && !touched.confirmation) return null;
    if (isAlreadyRegistered && confirmation.length === 0) return null;
    if (confirmation.length === 0) return "Confirma tu contraseña.";
    if (!isConfirmationMatch) return "Las contraseñas no coinciden.";
    return null;
  };

  const getTermsError = (): string | null => {
    if (!submitted) return null;
    if (!acceptedTerms)
      return "Debes aceptar los Términos y Condiciones para continuar.";
    return null;
  };

  const firstNameError = getFirstNameError();
  const lastNameError = getLastNameError();
  const emailError = getEmailError();
  const phoneError = getPhoneError();
  const passwordErrorMsg = getPasswordError();
  const confirmationError = getConfirmationError();
  const termsError = getTermsError();

  const handlePressSubmit = () => {
    setSubmitted(true);
    setTouched({
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      password: true,
      confirmation: true,
    });

    if (!isFormValid) {
      const firstErrorMessage =
        getFirstNameError() ||
        getLastNameError() ||
        getEmailError() ||
        getPhoneError() ||
        getPasswordError() ||
        getConfirmationError() ||
        getTermsError() ||
        "Por favor completa correctamente todos los campos.";
      a.run(() => {
        throw Error(firstErrorMessage);
      });
      return;
    }

    void create();
  };

  const create = () =>
    a.asyncRun(async () => {
      if (isAlreadyRegistered) {
        navigation.navigate("KycUpload");
        return;
      }
      const hash = await passwordHash(password);
      const response = await authService.register({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: cleanEmail,
        phone: rawPhone,
        password,
      });

      await syncFullCatalog(response.tokens.accessToken).catch(() => undefined);
      execute((r) => r.authenticateFromApi(response.user, hash));
    });

  return (
    <Page
      onBack={handleBack}
      contentContainerStyle={styles.page}
      footer={
        <View style={styles.footerContainer}>
          <Button
            label={a.busy ? "Guardando datos..." : isAlreadyRegistered ? "Continuar a verificación de cédula" : "Crear cuenta y continuar"}
            busy={a.busy}
            onPress={handlePressSubmit}
            icon="arrow-forward"
            style={styles.submitButton}
            testID="register_submit_button"
          />
          <Button
            label="Volver a Iniciar sesión"
            icon="arrow-back"
            variant="ghost"
            onPress={handleBack}
            style={styles.backLinkRow}
            textStyle={styles.backLinkText}
          />
        </View>
      }
    >
      <MotionSection>
      {/* Cabecera de etapas */}
      <View style={styles.stepHeader}>
        <View style={styles.stepLabels}>
          <Text style={styles.stepIndex}>Paso 1 de 3</Text>
          <Text style={styles.stepTitle}>Datos de Cuenta</Text>
        </View>
        <View accessibilityRole="progressbar" accessibilityLabel="Progreso del registro" accessibilityValue={{ min: 0, max: 3, now: 1, text: "Paso 1 de 3" }} style={styles.progressBar}>
          <View style={[styles.progressTrack, { width: "33%" }]} />
        </View>
      </View>

      {/* Título y descripción */}
      <View style={styles.titleSection}>
        <Text accessibilityRole="header" style={styles.mainHeading}>Crea tu cuenta</Text>
        <Text style={styles.mainDescription}>
          Únete a Laundry Clean & Fresh para programar recogidas eco-amigables y
          lavandería experta hasta tu puerta.
        </Text>
      </View>

      {/* Formulario unificado */}
      <View style={styles.formCard}>
        {/* Nombre */}
        <View style={styles.fieldGroup}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Nombre</Text>
            <Text style={styles.charCounter}>{firstName.length}/50</Text>
          </View>
          <View
            style={[
              styles.inputContainer,
              focusedField === "firstName" && styles.inputContainerFocused,
              !!firstNameError && styles.inputContainerError,
            ]}
          >
            <Icon
              name="person-outline"
              size={18}
              color={firstNameError ? contentColors.danger : contentColors.muted}
            />
            <TextInput
              value={firstName}
              accessibilityLabel="Nombre"
              onFocus={() => setFocusedField("firstName")}
              onChangeText={setFirstName}
              onBlur={() => markTouched("firstName")}
              placeholder="Ej. María"
              placeholderTextColor={contentColors.disabled}
              maxLength={50}
              autoComplete="given-name"
              textContentType="givenName"
              style={styles.textInput}
              testID="register_first_name"
            />
          </View>
          {firstNameError && (
            <View style={styles.errorRow}>
              <Icon name="alert-circle" size={13} color={contentColors.danger} />
              <Text style={styles.errorText}>{firstNameError}</Text>
            </View>
          )}
        </View>

        {/* Apellido */}
        <View style={styles.fieldGroup}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Apellido</Text>
            <Text style={styles.charCounter}>{lastName.length}/50</Text>
          </View>
          <View
            style={[
              styles.inputContainer,
              focusedField === "lastName" && styles.inputContainerFocused,
              !!lastNameError && styles.inputContainerError,
            ]}
          >
            <Icon
              name="person-outline"
              size={18}
              color={lastNameError ? contentColors.danger : contentColors.muted}
            />
            <TextInput
              value={lastName}
              accessibilityLabel="Apellido"
              onFocus={() => setFocusedField("lastName")}
              onChangeText={setLastName}
              onBlur={() => markTouched("lastName")}
              placeholder="Ej. Torres"
              placeholderTextColor={contentColors.disabled}
              maxLength={50}
              autoComplete="family-name"
              textContentType="familyName"
              style={styles.textInput}
              testID="register_last_name"
            />
          </View>
          {lastNameError && (
            <View style={styles.errorRow}>
              <Icon name="alert-circle" size={13} color={contentColors.danger} />
              <Text style={styles.errorText}>{lastNameError}</Text>
            </View>
          )}
        </View>

        {/* Correo electrónico */}
        <View style={styles.fieldGroup}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Correo electrónico</Text>
            <Text style={styles.charCounter}>{email.length}/50</Text>
          </View>
          <View
            style={[
              styles.inputContainer,
              focusedField === "email" && styles.inputContainerFocused,
              !!emailError && styles.inputContainerError,
            ]}
          >
            <Icon
              name="mail-outline"
              size={18}
              color={emailError ? contentColors.danger : contentColors.muted}
            />
            <TextInput
              value={email}
              accessibilityLabel="Correo electrónico"
              onFocus={() => setFocusedField("email")}
              onChangeText={setEmail}
              onBlur={() => markTouched("email")}
              placeholder="maria.torres@email.com"
              placeholderTextColor={contentColors.disabled}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              maxLength={50}
              style={styles.textInput}
              testID="register_email"
            />
          </View>
          {emailError && (
            <View style={styles.errorRow}>
              <Icon name="alert-circle" size={13} color={contentColors.danger} />
              <Text style={styles.errorText}>{emailError}</Text>
            </View>
          )}
        </View>

        {/* Teléfono móvil con prefijo de Ecuador */}
        <View style={styles.fieldGroup}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Teléfono móvil</Text>
            <Text style={styles.charCounter}>{rawPhone.length}/10</Text>
          </View>
          <View style={styles.phoneRow}>
            <View
              style={[
                styles.countryCodeBadge,
                !!phoneError && styles.inputContainerError,
              ]}
            >
              <Text style={styles.countryCodeText}>EC +593</Text>
            </View>
            <View
              style={[
                styles.inputContainer,
                focusedField === "phone" && styles.inputContainerFocused,
                styles.phoneInputContainer,
                !!phoneError && styles.inputContainerError,
              ]}
            >
              <Icon
                name="call-outline"
                size={18}
                color={phoneError ? contentColors.danger : contentColors.muted}
              />
              <TextInput
                value={phone}
                accessibilityLabel="Teléfono móvil"
                onFocus={() => setFocusedField("phone")}
                onChangeText={(v) => {
                  const cleaned = v.replace(/\D/g, "").slice(0, 10);
                  setPhone(cleaned);
                }}
                onBlur={() => markTouched("phone")}
                placeholder="0991234567"
                placeholderTextColor={contentColors.disabled}
                keyboardType="phone-pad"
                maxLength={10}
                autoComplete="tel"
                style={styles.textInput}
                testID="register_phone"
              />
            </View>
          </View>
          {phoneError ? (
            <View style={styles.errorRow}>
              <Icon name="alert-circle" size={13} color={contentColors.danger} />
              <Text style={styles.errorText}>{phoneError}</Text>
            </View>
          ) : (
            <Text style={styles.helperText}>
              10 dígitos iniciando con 0 (ej. 0991234567).
            </Text>
          )}
        </View>

        {/* Contraseña */}
        <View style={styles.fieldGroup}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Contraseña</Text>
            <Text style={styles.charCounter}>{password.length}/12</Text>
          </View>
          <View
            style={[
              styles.inputContainer,
              focusedField === "password" && styles.inputContainerFocused,
              !!passwordErrorMsg && styles.inputContainerError,
            ]}
          >
            <Icon
              name="lock-closed-outline"
              size={18}
              color={passwordErrorMsg ? contentColors.danger : contentColors.muted}
            />
            <TextInput
              value={password}
              accessibilityLabel="Contraseña"
              onFocus={() => setFocusedField("password")}
              onChangeText={(v) => setPassword(v.slice(0, 12))}
              onBlur={() => markTouched("password")}
              placeholder="8 a 12 caracteres"
              placeholderTextColor={contentColors.disabled}
              maxLength={12}
              secureTextEntry={!showPassword}
              style={styles.textInput}
              testID="register_password"
            />
            <Pressable
              onPress={() => setShowPassword((p) => !p)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Alternar visualización de contraseña"
              style={styles.passwordToggle}
            >
              <Icon
                name={showPassword ? "eye-off-outline" : "eye-outline"}
                size={18}
                color={contentColors.muted}
              />
            </Pressable>
          </View>

          {passwordErrorMsg && (
            <View style={styles.errorRow}>
              <Icon name="alert-circle" size={13} color={contentColors.danger} />
              <Text style={styles.errorText}>{passwordErrorMsg}</Text>
            </View>
          )}

          {/* Barra indicadora y requisitos de contraseña */}
          {password.length > 0 && (
            <View style={styles.passwordValidationBox}>
              <View style={styles.strengthRow}>
                <View style={styles.strengthTrack}>
                  <View
                    style={[
                      styles.strengthBar,
                      {
                        width: isPasswordValid
                          ? "100%"
                          : hasMinChars && hasMaxChars
                          ? "60%"
                          : "30%",
                        backgroundColor: isPasswordValid
                          ? contentColors.success
                          : hasMinChars && hasMaxChars
                          ? contentColors.warning
                          : contentColors.danger,
                      },
                    ]}
                  />
                </View>
                <Text
                  style={[
                    styles.strengthLabel,
                    {
                      color: isPasswordValid
                        ? contentColors.success
                        : hasMinChars && hasMaxChars
                        ? contentColors.warning
                        : contentColors.danger,
                    },
                  ]}
                >
                  {isPasswordValid
                    ? "Segura"
                    : hasMinChars && hasMaxChars
                    ? "Media"
                    : "Débil"}
                </Text>
              </View>

              <View style={styles.requirementsRow}>
                <View style={styles.requirementItem}>
                  <Icon
                    name={
                      hasLengthRange
                        ? "checkmark-circle"
                        : "checkmark-circle-outline"
                    }
                    size={14}
                    color={hasLengthRange ? contentColors.success : contentColors.disabled}
                  />
                  <Text
                    style={[
                      styles.requirementText,
                      hasLengthRange && styles.requirementTextActive,
                    ]}
                  >
                    8 a 12 caracteres
                  </Text>
                </View>
                <View style={styles.requirementItem}>
                  <Icon
                    name={
                      hasUppercase
                        ? "checkmark-circle"
                        : "checkmark-circle-outline"
                    }
                    size={14}
                    color={hasUppercase ? contentColors.success : contentColors.disabled}
                  />
                  <Text
                    style={[
                      styles.requirementText,
                      hasUppercase && styles.requirementTextActive,
                    ]}
                  >
                    Una mayúscula
                  </Text>
                </View>
                <View style={styles.requirementItem}>
                  <Icon
                    name={
                      hasNumber
                        ? "checkmark-circle"
                        : "checkmark-circle-outline"
                    }
                    size={14}
                    color={hasNumber ? contentColors.success : contentColors.disabled}
                  />
                  <Text
                    style={[
                      styles.requirementText,
                      hasNumber && styles.requirementTextActive,
                    ]}
                  >
                    Un número
                  </Text>
                </View>
              </View>
            </View>
          )}
        </View>

        {/* Confirmar contraseña */}
        <View style={styles.fieldGroup}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Confirmar contraseña</Text>
            <Text style={styles.charCounter}>{confirmation.length}/12</Text>
          </View>
          <View
            style={[
              styles.inputContainer,
              focusedField === "confirmation" && styles.inputContainerFocused,
              !!confirmationError && styles.inputContainerError,
            ]}
          >
            <Icon
              name="lock-closed-outline"
              size={18}
              color={confirmationError ? contentColors.danger : contentColors.muted}
            />
            <TextInput
              value={confirmation}
              accessibilityLabel="Confirmar contraseña"
              onFocus={() => setFocusedField("confirmation")}
              onChangeText={(v) => setConfirmation(v.slice(0, 12))}
              onBlur={() => markTouched("confirmation")}
              placeholder="Repite tu contraseña"
              placeholderTextColor={contentColors.disabled}
              maxLength={12}
              secureTextEntry={!showPassword}
              style={styles.textInput}
              testID="register_password_confirmation"
            />
            {isConfirmationMatch ? (
              <Icon name="checkmark-circle" size={18} color={contentColors.success} />
            ) : null}
          </View>
          {confirmationError && (
            <View style={styles.errorRow}>
              <Icon name="alert-circle" size={13} color={contentColors.danger} />
              <Text style={styles.errorText}>{confirmationError}</Text>
            </View>
          )}
        </View>

        {/* Términos y Condiciones */}
        <View style={styles.fieldGroup}>
          <Pressable
            onPress={() => setAcceptedTerms((v) => !v)}
            style={styles.termsRow}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: acceptedTerms }}
          >
            <View
              style={[
                styles.checkbox,
                acceptedTerms && styles.checkboxChecked,
                !!termsError && styles.checkboxError,
              ]}
            >
              {acceptedTerms && (
                <Icon name="checkmark" size={14} color={contentColors.onPrimary} />
              )}
            </View>
            <Text style={styles.termsText}>
              Acepto los{" "}
              <Text style={styles.termsLink}>Términos y Condiciones</Text> y la{" "}
              <Text style={styles.termsLink}>Política de Privacidad</Text> de
              CFL.
            </Text>
          </Pressable>
          {termsError && (
            <View style={styles.errorRow}>
              <Icon name="alert-circle" size={13} color={contentColors.danger} />
              <Text style={styles.errorText}>{termsError}</Text>
            </View>
          )}
        </View>

        {a.feedback}
      </View>
      </MotionSection>
    </Page>
  );
}

const styles = StyleSheet.create({
  page: {
    maxWidth: 480,
    padding: theme.spacing.lg,
    paddingBottom: theme.spacing.xxl,
  },
  stepHeader: {
    gap: theme.spacing.sm,
  },
  stepLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  stepIndex: {
    ...theme.typography.caption,
    color: contentColors.greenText,
    backgroundColor: contentColors.greenSurface,
    borderRadius: theme.radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  stepTitle: {
    ...theme.typography.caption,
    color: contentColors.muted,
  },
  progressBar: {
    height: 6,
    backgroundColor: contentColors.surfaceLow,
    borderRadius: theme.radius.pill,
    overflow: "hidden",
  },
  progressTrack: {
    height: "100%",
    backgroundColor: contentColors.lime,
    borderRadius: theme.radius.pill,
  },
  titleSection: {
    gap: theme.spacing.xs,
  },
  mainHeading: {
    ...theme.typography.display,
    color: contentColors.text,
  },
  mainDescription: {
    ...theme.typography.body,
    color: contentColors.muted,
  },
  formCard: {
    backgroundColor: contentColors.surface,
    borderRadius: theme.radius.xl,
    padding: theme.spacing.lg,
    gap: theme.spacing.lg,
    ...theme.shadow.subtle,
  },
  fieldGroup: {
    gap: 6,
  },
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  label: {
    ...theme.typography.secondary,
    fontWeight: "600",
    color: contentColors.text,
  },
  charCounter: {
    ...theme.typography.caption,
    fontFamily: theme.fonts.mono,
    color: contentColors.disabled,
    fontWeight: "500",
  },
  helperText: {
    ...theme.typography.caption,
    fontWeight: "400",
    color: contentColors.muted,
    marginTop: 2,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: contentColors.surfaceLow,
    borderRadius: theme.radius.md,
    paddingHorizontal: 12,
    minHeight: theme.layout.button,
    paddingVertical: 12,
    gap: 10,
    borderWidth: 2,
    borderColor: "transparent",
  },
  inputContainerError: {
    borderColor: contentColors.danger,
    backgroundColor: contentColors.dangerSoft,
  },
  inputContainerFocused: {
    borderColor: contentColors.focus,
    backgroundColor: contentColors.infoSoft,
  },
  textInput: {
    ...theme.typography.body,
    flex: 1,
    minWidth: 0,
    outlineWidth: 0,
    color: contentColors.text,
    padding: 0,
  },
  phoneRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  countryCodeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: contentColors.surfaceLow,
    borderRadius: theme.radius.md,
    paddingHorizontal: 12,
    minHeight: theme.layout.button,
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  countryCodeText: {
    ...theme.typography.caption,
    color: contentColors.text,
  },
  phoneInputContainer: {
    flex: 1,
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 3,
  },
  errorText: {
    ...theme.typography.caption,
    color: contentColors.danger,
    fontWeight: "600",
    flex: 1,
  },
  passwordValidationBox: {
    marginTop: 6,
    gap: 8,
  },
  strengthRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  strengthTrack: {
    flex: 1,
    height: 4,
    backgroundColor: contentColors.border,
    borderRadius: 2,
    overflow: "hidden",
  },
  strengthBar: {
    height: "100%",
    borderRadius: 2,
  },
  strengthLabel: {
    ...theme.typography.caption,
    fontWeight: "700",
  },
  requirementsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  requirementItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  requirementText: {
    ...theme.typography.caption,
    color: contentColors.disabled,
    fontWeight: "500",
  },
  requirementTextActive: {
    color: contentColors.success,
  },
  termsRow: {
    minHeight: theme.layout.touch,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginTop: 4,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: contentColors.border,
    backgroundColor: contentColors.background,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  checkboxChecked: {
    backgroundColor: contentColors.primary,
    borderColor: contentColors.primary,
  },
  checkboxError: {
    borderColor: contentColors.danger,
    backgroundColor: contentColors.dangerSoft,
  },
  termsText: {
    ...theme.typography.secondary,
    flex: 1,
    color: contentColors.muted,
  },
  termsLink: {
    color: contentColors.primary,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
  footerContainer: {
    gap: 4,
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
  },
  submitButton: {
    ...theme.shadow.subtle,
    flexDirection: "row-reverse",
    borderRadius: theme.radius.md,
  },
  backLinkRow: {
    minHeight: theme.layout.touch,
    paddingVertical: 8,
  },
  backLinkText: {
    ...theme.typography.secondary,
    fontWeight: "600",
    color: contentColors.primary,
  },
  passwordToggle: {
    minWidth: theme.layout.touch,
    minHeight: theme.layout.touch,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: -12,
    marginRight: -12,
  },
});
