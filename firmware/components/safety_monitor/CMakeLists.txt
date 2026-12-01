idf_component_register(
    SRCS
        "src/electrode_diag.c"
        "src/safety_monitor.c"
    INCLUDE_DIRS "include"
    REQUIRES board_config esp_driver_gpio esp_driver_ledc esp_adc esp_timer freertos
    PRIV_REQUIRES log esp_system
)
