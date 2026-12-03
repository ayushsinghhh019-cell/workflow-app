package ai.studyflow.focusshield

import ai.studyflow.focusshield.shield.EssentialAppsPolicy
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class EssentialAppsPolicyTest {

    @Test
    fun essentialSystemAndEmergencyAppsAreNeverRestrictable() {
        val homeLaunchers = setOf("com.custom.launcher")

        assertTrue(EssentialAppsPolicy.isEssentialProtected(EssentialAppsPolicy.OWN_PACKAGE, homeLaunchers))
        assertTrue(EssentialAppsPolicy.isEssentialProtected("com.android.settings", homeLaunchers))
        assertTrue(EssentialAppsPolicy.isEssentialProtected("com.google.android.dialer", homeLaunchers))
        assertTrue(EssentialAppsPolicy.isEssentialProtected("com.android.emergency", homeLaunchers))
        assertTrue(EssentialAppsPolicy.isEssentialProtected("com.android.server.telecom", homeLaunchers))
        assertTrue(EssentialAppsPolicy.isEssentialProtected("com.android.systemui", homeLaunchers))
        assertTrue(EssentialAppsPolicy.isEssentialProtected("com.custom.launcher", homeLaunchers))
        assertTrue(EssentialAppsPolicy.isEssentialProtected("com.google.android.marvin.talkback", homeLaunchers))
    }

    @Test
    fun distractingSocialAppsCanBeRestricted() {
        assertFalse(EssentialAppsPolicy.isEssentialProtected("com.instagram.android"))
        assertTrue(EssentialAppsPolicy.isSuggestedRestrictedByDefault("com.instagram.android"))
        assertTrue(EssentialAppsPolicy.isSuggestedStudyApp("com.google.android.calculator", "Calculator"))
    }
}
