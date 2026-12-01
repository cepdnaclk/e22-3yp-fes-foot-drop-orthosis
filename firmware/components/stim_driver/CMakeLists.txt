idf_component_register(
    SRCS
        "src/shunt_monitor.c"
        "src/stim_ramp.c"
        "src/stim_driver.c"
    INCLUDE_DIRS "include"
    REQUIRES board_config hv_power_ctrl esp_driver_mcpwm esp_driver_gptimer esp_driver_gpio esp_adc esp_timer freertos
    PRIV_REQUIRES log
)
