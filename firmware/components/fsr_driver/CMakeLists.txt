idf_component_register(
    SRCS
        "src/fsr_driver.c"
    INCLUDE_DIRS "include"
    REQUIRES board_config esp_adc esp_timer freertos
    PRIV_REQUIRES log
)
