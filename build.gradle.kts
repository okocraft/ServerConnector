plugins {
    alias(libs.plugins.velocityPlugin)
}

repositories {
    mavenCentral()
}

velocityPlugin {
    velocity(libs.platform.velocity)
    jarName = "ServerConnector-${project.version}"
}

dependencies {
    compileOnly(libs.api)
    testImplementation(libs.api)
}
