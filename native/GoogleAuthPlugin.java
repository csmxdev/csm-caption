package bd.bro.mohasin.caption;

import android.os.CancellationSignal;
import android.util.Log;
import androidx.core.content.ContextCompat;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

@CapacitorPlugin(name = "GoogleAuth")
public class GoogleAuthPlugin extends Plugin {

    private static final String TAG = "GoogleAuthPlugin";

    @PluginMethod
    public void signIn(PluginCall call) {
        try {
            String clientId = call.getString("clientId");
            if (clientId == null || clientId.isEmpty()) {
                call.reject("Firebase setup ঠিক নেই: clientId খালি");
                return;
            }
            if (getActivity() == null) {
                call.reject("Activity পাওয়া যায়নি (native bridge সমস্যা)");
                return;
            }
            GetCredentialRequest request = new GetCredentialRequest.Builder()
                .addCredentialOption(new GetSignInWithGoogleOption.Builder(clientId).build())
                .build();
            CredentialManager.create(getContext()).getCredentialAsync(
                getActivity(), request, new CancellationSignal(), ContextCompat.getMainExecutor(getContext()),
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override
                    public void onResult(GetCredentialResponse response) {
                        try {
                            Credential c = response.getCredential();
                            if (c instanceof CustomCredential && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
                                JSObject out = new JSObject();
                                out.put("idToken", GoogleIdTokenCredential.createFrom(c.getData()).getIdToken());
                                call.resolve(out);
                            } else {
                                call.reject("Google account পাওয়া যায়নি (unexpected credential type: " + c.getType() + ")");
                            }
                        } catch (Exception e) {
                            Log.e(TAG, "onResult crash", e);
                            call.reject("Sign-in result পড়তে সমস্যা: " + e.getClass().getSimpleName() + ": " + e.getMessage());
                        }
                    }

                    @Override
                    public void onError(GetCredentialException e) {
                        Log.e(TAG, "getCredentialAsync onError", e);
                        call.reject("Sign in হয়নি [" + e.getType() + "]: " + e.getMessage());
                    }
                });
        } catch (Throwable t) {
            // কোনো synchronous crash হলেও JS promise ঝুলে না থেকে সবসময় reject হয়, যাতে button চেপে কোনো response না এলে "কেন হচ্ছে না" দেখা যায়
            Log.e(TAG, "signIn() crashed", t);
            call.reject("Sign-in শুরু করতে crash: " + t.getClass().getSimpleName() + ": " + t.getMessage());
        }
    }
}
