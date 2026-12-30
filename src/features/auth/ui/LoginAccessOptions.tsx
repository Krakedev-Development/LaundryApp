import { Text, View } from "react-native";
import { Button } from "../../../components/ui";
import { loginStyles } from "../../../components/ClientLoginPresentation";

export function LoginAccessOptions({
  onRegister,
}: {
  onRegister?: () => void;
}) {
  return (
    <>
      {onRegister ? (
        <View style={loginStyles.registration}>
          <View style={loginStyles.registrationCopy}>
          <Text style={loginStyles.registrationPrompt}>
            ¿Aún no tienes cuenta?
          </Text>
          <Text style={loginStyles.registrationTitle}>Agenda tu primer lavado</Text>
          </View>
          <Button
            label="Crear cuenta"
            secondary
            style={loginStyles.register}
            textStyle={loginStyles.registerText}
            testID="login_register_button"
            onPress={onRegister}
          />
        </View>
      ) : null}
    </>
  );
}
