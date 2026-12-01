idf_component_register(
    SRCS
        "src/orientation_filter.c"
        "src/zupt.c"
        "src/gait_fsm.c"
        "src/gait_engine.c"
    INCLUDE_DIRS "include"
    REQUIRES board_config imu_driver fsr_driver
    PRIV_REQUIRES log
)
